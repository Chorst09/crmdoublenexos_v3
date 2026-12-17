module.exports = {
  apps: [{
    name: 'nexoscrm-api',
    script: './backend/server.js',
    cwd: '/var/www/nexoscrm',
    instances: 1,
    exec_mode: 'fork',
    max_memory_restart: '1G',
    env: {
      NODE_ENV: 'production',
      PORT: 3026
    },
    error_file: '/root/.pm2/logs/nexoscrm-api-error.log',
    out_file: '/root/.pm2/logs/nexoscrm-api-out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    merge_logs: true,
    autorestart: true,
    watch: false,
    max_restarts: 10,
    min_uptime: '10s',
    listen_timeout: 10000
  }]
};
