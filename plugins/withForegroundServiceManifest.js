const { withAndroidManifest } = require('@expo/config-plugins');

const withForegroundServiceManifest = (config) => {
  return withAndroidManifest(config, (config) => {
    const androidManifest = config.modResults.manifest;
    
    // Add service declarations with foregroundServiceType
    if (!androidManifest.application[0].service) {
      androidManifest.application[0].service = [];
    }

    const services = [
      {
        $: {
          'android:name': 'com.supersami.foregroundservice.ForegroundService',
          'android:enabled': 'true',
          'android:exported': 'false',
          'android:foregroundServiceType': 'dataSync'
        }
      },
      {
        $: {
          'android:name': 'com.supersami.foregroundservice.ForegroundServiceTask', 
          'android:enabled': 'true',
          'android:exported': 'false',
          'android:foregroundServiceType': 'dataSync'
        }
      }
    ];

    services.forEach(service => {
      const exists = androidManifest.application[0].service.find(
        s => s.$['android:name'] === service.$['android:name']
      );
      if (!exists) {
        androidManifest.application[0].service.push(service);
      }
    });

    return config;
  });
};

module.exports = withForegroundServiceManifest;
