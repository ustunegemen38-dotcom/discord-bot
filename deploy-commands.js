require('dotenv').config();
const { REST, Routes, SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

const commands = [
  new SlashCommandBuilder()
    .setName('yasakla')
    .setDescription('Bir kullanıcıyı sunucudan yasaklar')
    .addUserOption(option =>
      option.setName('kullanici')
        .setDescription('Yasaklanacak kullanıcı')
        .setRequired(true))
    .addStringOption(option =>
      option.setName('sebep')
        .setDescription('Yasaklama sebebi')
        .setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .toJSON(),
  new SlashCommandBuilder()
    .setName('yasak-kaldir')
    .setDescription('Yasaklı bir kullanıcının banını kaldırır')
    .addStringOption(option =>
      option.setName('kullanici_id')
        .setDescription('Banı kaldırılacak kullanıcının ID\'si')
        .setRequired(true))
    .addStringOption(option =>
      option.setName('sebep')
        .setDescription('Yasağın kaldırılma sebebi')
        .setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .toJSON()
];

const rest = new REST().setToken(process.env.DISCORD_TOKEN);

(async () => {
  try {
    console.log('Komutlar yükleniyor...');

    await rest.put(
      Routes.applicationGuildCommands('1535248711813169202', '1535264709798793359'),
      { body: commands }
    );

    console.log('Başarılı! Komutlar yüklendi.');
  } catch (error) {
    console.error(error);
  }
})();