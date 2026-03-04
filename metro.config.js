const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

config.watcher = config.watcher || {};
config.watcher.additionalExts = config.watcher.additionalExts || [];

config.resolver = config.resolver || {};
config.resolver.blockList = [
  /\.local\/skills\/\.tmp-.*/,
  /\.local\/skills\/\.old-.*/,
];

module.exports = config;
