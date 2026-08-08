require('dotenv').config();
const { Client, GatewayIntentBits, PermissionFlagsBits, EmbedBuilder, AuditLogEvent, ChannelType } = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildModeration,
  ]
});

const channelDeleteTracker = new Map();
const roleDeleteTracker = new Map();
const roleChangeTracker = new Map();

async function korumaDM(user, baslik, aciklama) {
  try {
    const embed = new EmbedBuilder()
      .setColor('#000000')
      .setTitle(baslik)
      .setDescription(aciklama)
      .setTimestamp();
    await user.send({ embeds: [embed] });
  } catch (err) {
    console.log('Koruma DM gonderilemedi.');
  }
}

client.once('ready', () => {
  console.log(`Bot aktif: ${client.user.tag}`);
});

client.on('messageCreate', (message) => {
  if (message.author.bot) return;
  if (message.content === '!merhaba') {
    message.reply('Merhaba! Ben calisiyorum');
  }
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === 'yasakla') {
    const kullanici = interaction.options.getUser('kullanici');
    const sebep = interaction.options.getString('sebep') || 'Sebep belirtilmedi';
    const member = interaction.guild.members.cache.get(kullanici.id);

    if (!member) {
      return interaction.reply({ content: 'Bu kullanici sunucuda bulunamadi.', ephemeral: true });
    }
    if (!member.bannable) {
      return interaction.reply({ content: 'Bu kullaniciyi yasaklayamiyorum.', ephemeral: true });
    }

    try {
      try {
        const dmEmbed = new EmbedBuilder()
          .setColor('#000000')
          .setTitle('Yasaklandin')
          .setDescription(`**${interaction.guild.name}** sunucusundan yasaklandin.`)
          .addFields(
            { name: 'Sebep', value: sebep },
            { name: 'Yasaklayan', value: interaction.user.tag }
          )
          .setTimestamp();
        await kullanici.send({ embeds: [dmEmbed] });
      } catch (dmErr) {
        console.log('DM gonderilemedi.');
      }

      await member.ban({ reason: sebep });

      const successEmbed = new EmbedBuilder()
        .setColor('#000000')
        .setDescription(`**${kullanici.tag}** sunucudan yasaklandi.\n**Sebep:** ${sebep}`);
      await interaction.reply({ embeds: [successEmbed] });
    } catch (err) {
      console.error(err);
      await interaction.reply({ content: 'Yasaklama sirasinda bir hata olustu.', ephemeral: true });
    }
  }

  if (interaction.commandName === 'yasak-kaldir') {
    const kullaniciId = interaction.options.getString('kullanici_id');
    const sebep = interaction.options.getString('sebep') || 'Sebep belirtilmedi';

    try {
      await interaction.guild.members.unban(kullaniciId);

      try {
        const kullanici = await client.users.fetch(kullaniciId);
        const dmEmbed = new EmbedBuilder()
          .setColor('#000000')
          .setTitle('Yasagin Kaldirildi')
          .setDescription(`**${interaction.guild.name}** sunucusundaki yasagin kaldirildi.`)
          .addFields(
            { name: 'Sebep', value: sebep },
            { name: 'Kaldiran', value: interaction.user.tag }
          )
          .setTimestamp();
        await kullanici.send({ embeds: [dmEmbed] });
      } catch (dmErr) {
        console.log('DM gonderilemedi.');
      }

      const unbanEmbed = new EmbedBuilder()
        .setColor('#000000')
        .setDescription(`Kullanici (ID: ${kullaniciId}) yasagi kaldirildi.\n**Sebep:** ${sebep}`);
      await interaction.reply({ embeds: [unbanEmbed] });
    } catch (err) {
      console.error(err);
      await interaction.reply({ content: 'Ban kaldirilamadi.', ephemeral: true });
    }
  }
});

client.on('channelDelete', async (channel) => {
  try {
    if (!channel.guild) return;

    console.log(`[channelDelete] Silinen: ${channel.name}, tip: ${channel.type}`);

    await new Promise(resolve => setTimeout(resolve, 2000));
    const logs = await channel.guild.fetchAuditLogs({ type: AuditLogEvent.ChannelDelete, limit: 10 });
    const entry = logs.entries.find(e => e.target.id === channel.id);

    console.log(`[channelDelete] Audit log bulundu mu: ${!!entry}`);
    if (!entry) return;

    const executor = entry.executor;
    if (!executor || executor.bot) return;

    console.log(`[channelDelete] Silen: ${executor.tag}`);

    if (!channelDeleteTracker.has(executor.id)) {
      channelDeleteTracker.set(executor.id, { count: 0, channels: [], timer: null });
    }
    const data = channelDeleteTracker.get(executor.id);
    data.count++;
    data.channels.push({
      oldId: channel.id,
      name: channel.name,
      type: channel.type,
      parentOldId: channel.parentId,
      position: channel.rawPosition ?? channel.position,
      topic: channel.topic ?? null,
      nsfw: channel.nsfw ?? false,
      bitrate: channel.bitrate ?? undefined,
      userLimit: channel.userLimit ?? undefined,
      permissionOverwrites: channel.permissionOverwrites
        ? channel.permissionOverwrites.cache.map(o => ({ id: o.id, type: o.type, allow: o.allow.bitfield, deny: o.deny.bitfield }))
        : [],
    });

    console.log(`[channelDelete] ${executor.tag} icin sayac: ${data.count}`);

    if (data.timer) clearTimeout(data.timer);
    data.timer = setTimeout(() => channelDeleteTracker.delete(executor.id), 20000);

    if (data.count > 2) {
      console.log('[channelDelete] Esik asildi, ceza uygulaniyor.');

      const member = await channel.guild.members.fetch(executor.id).catch(() => null);
      if (member) {
        const rolesToRemove = member.roles.cache.filter(r => r.id !== channel.guild.id);
        await member.roles.remove(rolesToRemove).catch((e) => console.error('[channelDelete] Rol alma hatasi:', e));
        await korumaDM(member.user, 'Bot Korumasi', 'Kisa surede 2den fazla kanal sildiginiz icin tum rolleriniz alinmistir.');
      } else {
        console.log('[channelDelete] Uye bulunamadi, rol alinamadi.');
      }

      const idMap = {};
      const kategoriler = data.channels.filter(ch => ch.type === ChannelType.GuildCategory);
      for (const ch of kategoriler) {
        const created = await channel.guild.channels.create({
          name: ch.name,
          type: ch.type,
          position: ch.position,
          permissionOverwrites: ch.permissionOverwrites,
        }).catch((e) => { console.error('[channelDelete] Kategori olusturulamadi:', e); return null; });
        if (created) idMap[ch.oldId] = created.id;
      }

      const digerKanallar = data.channels.filter(ch => ch.type !== ChannelType.GuildCategory);
      for (const ch of digerKanallar) {
        let parentId = null;
        if (ch.parentOldId) {
          if (idMap[ch.parentOldId]) {
            parentId = idMap[ch.parentOldId];
          } else if (channel.guild.channels.cache.has(ch.parentOldId)) {
            parentId = ch.parentOldId;
          }
        }

        await channel.guild.channels.create({
          name: ch.name,
          type: ch.type,
          parent: parentId,
          position: ch.position,
          topic: ch.topic,
          nsfw: ch.nsfw,
          bitrate: ch.bitrate,
          userLimit: ch.userLimit,
          permissionOverwrites: ch.permissionOverwrites,
        }).catch((e) => console.error('[channelDelete] Kanal olusturulamadi:', e));
      }

      channelDeleteTracker.delete(executor.id);
    }
  } catch (err) {
    console.error('[channelDelete] Genel hata:', err);
  }
});

client.on('roleDelete', async (role) => {
  try {
    console.log(`[roleDelete] Silinen rol: ${role.name}`);

    await new Promise(resolve => setTimeout(resolve, 2000));
    const logs = await role.guild.fetchAuditLogs({ type: AuditLogEvent.RoleDelete, limit: 10 });
    const entry = logs.entries.find(e => e.target.id === role.id);

    console.log(`[roleDelete] Audit log bulundu mu: ${!!entry}`);
    if (!entry) return;

    const executor = entry.executor;
    if (!executor || executor.bot) return;

    console.log(`[roleDelete] Silen: ${executor.tag}`);

    if (!roleDeleteTracker.has(executor.id)) {
      roleDeleteTracker.set(executor.id, { count: 0, roles: [], timer: null });
    }
    const data = roleDeleteTracker.get(executor.id);
    data.count++;
    data.roles.push({
      name: role.name,
      color: role.color,
      hoist: role.hoist,
      permissions: role.permissions.bitfield,
      mentionable: role.mentionable,
      position: role.rawPosition ?? role.position,
    });

    console.log(`[roleDelete] ${executor.tag} icin sayac: ${data.count}`);

    if (data.timer) clearTimeout(data.timer);
    data.timer = setTimeout(() => roleDeleteTracker.delete(executor.id), 20000);

    if (data.count > 3) {
      console.log('[roleDelete] Esik asildi, ceza uygulaniyor.');

      const member = await role.guild.members.fetch(executor.id).catch(() => null);
      if (member) {
        const rolesToRemove = member.roles.cache.filter(r => r.id !== role.guild.id);
        await member.roles.remove(rolesToRemove).catch((e) => console.error('[roleDelete] Rol alma hatasi:', e));
        await korumaDM(member.user, 'Bot Korumasi', 'Kisa surede 3ten fazla rol sildiginiz icin tum rolleriniz alinmistir.');
      }

      for (const r of data.roles) {
        const newRole = await role.guild.roles.create({
          name: r.name,
          color: r.color,
          hoist: r.hoist,
          permissions: r.permissions,
          mentionable: r.mentionable,
        }).catch((e) => { console.error('[roleDelete] Rol olusturulamadi:', e); return null; });

        if (newRole) {
          await newRole.setPosition(r.position).catch((e) => console.error('[roleDelete] Pozisyon ayarlanamadi:', e));
        }
      }

      roleDeleteTracker.delete(executor.id);
    }
  } catch (err) {
    console.error('[roleDelete] Genel hata:', err);
  }
});

client.on('roleCreate', async (role) => {
  try {
    console.log(`[roleCreate] Yeni rol: ${role.name}, admin: ${role.permissions.has(PermissionFlagsBits.Administrator)}`);

    if (!role.permissions.has(PermissionFlagsBits.Administrator)) return;

    await new Promise(resolve => setTimeout(resolve, 2000));

    const logs = await role.guild.fetchAuditLogs({ type: AuditLogEvent.RoleCreate, limit: 10 });
    const entry = logs.entries.find(e => e.target.id === role.id);
    if (!entry) return;

    const executor = entry.executor;
    if (!executor || executor.bot) return;

    const member = await role.guild.members.fetch(executor.id).catch(() => null);
    if (member) {
      const rolesToRemove = member.roles.cache.filter(r => r.id !== role.guild.id);
      await member.roles.remove(rolesToRemove).catch((e) => console.error('[roleCreate] Rol alma hatasi:', e));
      await korumaDM(member.user, 'Bot Korumasi', 'Yonetici yetkisinde bir rol olusturdugunuz icin tum rolleriniz alinmis ve rol silinmistir.');
    }

    await role.delete('Yetkisiz yonetici rolu olusturma').catch((e) => console.error('[roleCreate] Rol silinemedi:', e));
  } catch (err) {
    console.error('[roleCreate] Genel hata:', err);
  }
});

client.on('roleUpdate', async (oldRole, newRole) => {
  try {
    const oncedenAdminYoktu = !oldRole.permissions.has(PermissionFlagsBits.Administrator);
    const simdiAdminVar = newRole.permissions.has(PermissionFlagsBits.Administrator);

    if (!oncedenAdminYoktu || !simdiAdminVar) return;

    console.log(`[roleUpdate] ${newRole.name} rolune admin yetkisi eklendi.`);

    await new Promise(resolve => setTimeout(resolve, 2000));

    const logs = await newRole.guild.fetchAuditLogs({ type: AuditLogEvent.RoleUpdate, limit: 10 });
    const entry = logs.entries.find(e => e.target.id === newRole.id);
    if (!entry) return;

    const executor = entry.executor;
    if (!executor || executor.bot) return;

    const member = await newRole.guild.members.fetch(executor.id).catch(() => null);
    if (member) {
      const rolesToRemove = member.roles.cache.filter(r => r.id !== newRole.guild.id);
      await member.roles.remove(rolesToRemove).catch((e) => console.error('[roleUpdate] Rol alma hatasi:', e));
      await korumaDM(member.user, 'Bot Korumasi', 'Bir role yonetici yetkisi verdiginiz icin tum rolleriniz alinmis ve rol silinmistir.');
    }

    await newRole.delete('Yetkisiz sekilde role yonetici izni verildi').catch((e) => console.error('[roleUpdate] Rol silinemedi:', e));
  } catch (err) {
    console.error('[roleUpdate] Genel hata:', err);
  }
});

client.on('guildMemberAdd', async (member) => {
  try {
    console.log(`[guildMemberAdd] Yeni uye: ${member.user.tag}, bot mu: ${member.user.bot}`);
    if (!member.user.bot) return;

    await new Promise(resolve => setTimeout(resolve, 2000));
    const logs = await member.guild.fetchAuditLogs({ type: AuditLogEvent.BotAdd, limit: 10 });
    const entry = logs.entries.find(e => e.target.id === member.id);
    console.log(`[guildMemberAdd] Audit log bulundu mu: ${!!entry}`);
    if (!entry) return;

    const executor = entry.executor;

    await member.kick('Yetkisiz bot ekleme').catch((e) => console.error('[guildMemberAdd] Bot kicklenemedi:', e));

    if (executor) {
      const adder = await member.guild.members.fetch(executor.id).catch(() => null);
      if (adder) {
        const rolesToRemove = adder.roles.cache.filter(r => r.id !== member.guild.id);
        await adder.roles.remove(rolesToRemove).catch((e) => console.error('[guildMemberAdd] Rol alma hatasi:', e));
        await korumaDM(adder.user, 'Bot Korumasi', 'Sunucuya discord botu ekledginiz icin tum rolleriniz alinmistir.');
      }
    }
  } catch (err) {
    console.error('[guildMemberAdd] Genel hata:', err);
  }
});

client.on('guildMemberUpdate', async (oldMember, newMember) => {
  try {
    const oldRoles = oldMember.roles.cache;
    const newRoles = newMember.roles.cache;

    const addedRoles = newRoles.filter(r => !oldRoles.has(r.id) && r.id !== newMember.guild.id);
    const removedRoles = oldRoles.filter(r => !newRoles.has(r.id) && r.id !== newMember.guild.id);

    if (addedRoles.size === 0 && removedRoles.size === 0) return;

    console.log(`[guildMemberUpdate] ${newMember.user.tag} icin rol degisikligi. Eklenen: ${addedRoles.size}, Cikarilan: ${removedRoles.size}`);

    await new Promise(resolve => setTimeout(resolve, 2000));
    const logs = await newMember.guild.fetchAuditLogs({ type: AuditLogEvent.MemberRoleUpdate, limit: 10 });
    const entry = logs.entries.find(e => e.target.id === newMember.id && Date.now() - e.createdTimestamp < 15000);

    console.log(`[guildMemberUpdate] Audit log bulundu mu: ${!!entry}`);
    if (!entry) return;

    const executor = entry.executor;
    if (!executor || executor.bot || executor.id === newMember.id) return;

    if (!roleChangeTracker.has(executor.id)) {
      roleChangeTracker.set(executor.id, { count: 0, actions: [], timer: null });
    }
    const data = roleChangeTracker.get(executor.id);

    addedRoles.forEach(r => {
      data.count++;
      data.actions.push({ type: 'add', memberId: newMember.id, roleId: r.id });
    });
    removedRoles.forEach(r => {
      data.count++;
      data.actions.push({ type: 'remove', memberId: newMember.id, roleId: r.id });
    });

    console.log(`[guildMemberUpdate] ${executor.tag} icin toplam sayac: ${data.count}`);

    if (data.timer) clearTimeout(data.timer);
    data.timer = setTimeout(() => roleChangeTracker.delete(executor.id), 60000);

    if (data.count > 10) {
      console.log('[guildMemberUpdate] Esik asildi, ceza uygulaniyor.');

      for (const action of data.actions) {
        const m = await newMember.guild.members.fetch(action.memberId).catch(() => null);
        if (!m) continue;
        if (action.type === 'add') {
          await m.roles.remove(action.roleId).catch(() => {});
        } else {
          await m.roles.add(action.roleId).catch(() => {});
        }
      }

      const actor = await newMember.guild.members.fetch(executor.id).catch(() => null);
      if (actor) {
        const rolesToRemove = actor.roles.cache.filter(r => r.id !== newMember.guild.id);
        await actor.roles.remove(rolesToRemove).catch((e) => console.error('[guildMemberUpdate] Rol alma hatasi:', e));
        await korumaDM(actor.user, 'Bot Korumasi', '10dan fazla rol islemi yaptiginiz icin tum rolleriniz alinmistir.');
      }

      roleChangeTracker.delete(executor.id);
    }
  } catch (err) {
    console.error('[guildMemberUpdate] Genel hata:', err);
  }
});

client.login(process.env.DISCORD_TOKEN);