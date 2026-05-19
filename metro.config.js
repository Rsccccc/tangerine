// metro.config.js – forces the web build to use a local shim for AsyncStorage
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const defaultConfig = getDefaultConfig(__dirname);

// When any code does `import AsyncStorage from '@react-native-async-storage/async-storage'`
// Metro will actually load the file below instead.
defaultConfig.resolver.extraNodeModules = {
    '@react-native-async-storage/async-storage':
        path.resolve(__dirname, 'src/lib/asyncStorageWeb.ts'),
};

module.exports = defaultConfig;
