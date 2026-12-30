const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const sharedCoreRoot = path.resolve(projectRoot, '../packages/core');

const config = getDefaultConfig(projectRoot);
config.watchFolders = [sharedCoreRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
];

module.exports = config;
