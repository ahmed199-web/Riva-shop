const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const config = getDefaultConfig(__dirname);

config.resolver = {
  ...config.resolver,
  blockList: [
    /\.local\/.*/,
    /\.cache\/.*/,
    /static-build\/.*/,
    /server_dist\/.*/,
    /migrations\/.*/,
    /attached_assets\/.*/,
  ],
};

module.exports = config;
