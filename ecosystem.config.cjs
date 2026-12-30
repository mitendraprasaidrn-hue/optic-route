module.exports = {
  apps: [
    {
      name: 'optiroute-console',
      script: './node_modules/.bin/tsx',
      args: 'server.ts',
      instances: 1,
      autorestart: true,
      restart_delay: 3000,
      watch: false,
      max_memory_restart: '512M',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      env: {
        NODE_ENV: 'production',
        TRUST_PROXY: 'true',
      },
    },
  ],
};
