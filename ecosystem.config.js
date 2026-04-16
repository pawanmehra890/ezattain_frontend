module.exports = {
  apps: [
    {
      name: 'shelterly-fe',
      script: 'node_modules/.bin/next',
      args: 'start',
      cwd: '/var/www/shelterly_frontend',   // adjust to your server path
      instances: 1,
      exec_mode: 'fork',
      watch: false,
      max_memory_restart: '600M',
      env_production: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
      // Logging
      out_file: '/tmp/shelterly_fe.log',
      error_file: '/tmp/shelterly_fe_error.log',
      merge_logs: true,
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      // Restart policy
      autorestart: true,
      restart_delay: 3000,
      max_restarts: 10,
      min_uptime: '10s',
    },
  ],
};
