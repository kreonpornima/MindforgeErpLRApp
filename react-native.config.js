module.exports = {
  dependencies: {
    'react-native-worklets-core': {
      platforms: {
        android: null, // disable autolinking for android (handled by react-native-worklets)
        ios: null,     // disable autolinking for ios (handled by react-native-worklets)
      },
    },
  },
};
