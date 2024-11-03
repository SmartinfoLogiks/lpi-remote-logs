module.exports = {
  apps : [{
    name: 'LogiksLogs',
    script: 'index.js',
    instances : '1',
    watch: ["api/*"],
    max_memory_restart: '1024M',
    exec_mode : "cluster",
    env: {
        "NODE_ENV": "production"
    }
  }]
};
