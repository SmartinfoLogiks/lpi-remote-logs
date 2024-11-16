const packageConfig = require('../package.json');

const bunyan = require('bunyan');
const RotatingFileStream = require('bunyan-rotating-file-stream');
const ringbuffer = new bunyan.RingBuffer({ limit: 100 });

module.exports = {
    name: packageConfig.title,
	version: packageConfig.version,
	packageid: packageConfig.name,
	env: process.env.NODE_ENV || 'development',
	port: process.env.PORT || 9090,
	host: process.env.HOST || "0.0.0.0",

	log_port: 9091,

	welcome: "Welcome to LogiksLog Server",

    debug: true,
	audit: false,
	log_requests: false,
	log_sql: false,
	intercept_axios_request: false,
	intercept_axios_response: false,
	default_lang: "en-gb",

    SALT_KEY: "IzxTjEMNHfhiJNpp",
	AUTHJWT: {
		secret: "Zv7QFrJWhSz6j3kA",
		expires: (60*60) //1 hour of expiration
	},

	logkeys: {
		"default": {
			"auth-key": "b2KxMlsE",
			"validate": {
				"b": "required"
			},
			"logdb": {
				"type": "mongodb",
				"uri": 'mongodb://127.0.0.1:27017',
				"dbname": "test0",
			},
		},
		"test1": {
			"auth-key": "k3Rb7r3w",
			"logdb": {
				"type": "mongodb",
				"uri": 'mongodb://127.0.0.1:27017',
				"dbname": "test1",
			},
		},
		"test2": {
			"auth-key": "a3iPcQqD",
			"logdb": {
				"type": "mongodb",
				"uri": 'mongodb://127.0.0.1:27017',
				"dbname": "test2",
			},
		}
	},

    cache : {
		enable: true,
        type: "redis",
		host: '127.0.0.1',   // Redis host
		port: 6379,          // Redis port
		family: 4,           // 4 (IPv4) or 6 (IPv6)
		//password: 'auth',
		db: 0
	},
	queue : {
		enable: false,
        type: "rabbit",
		host: 'amqp://rabbit01:rabbit01@127.0.0.1:5672'
	},
	
    LOGGER: {
		default: [
			{
	            level: 'info',
	            path: './logs/info.log'
	        },
	        {
	            level: 'debug',
	            stream: process.stdout
	        },
	        {
	            level: 'error',
	            stream: new RotatingFileStream({
	                path: './logs/error.log',
	                period: '1d',          // daily rotation
	                totalFiles: 10,        // keep up to 10 back copies
	                rotateExisting: true,  // Give ourselves a clean file when we start up, based on period
	                threshold: '10m',      // Rotate log files larger than 10 megabytes
	                totalSize: '20m',      // Don't keep more than 20mb of archived log files
	                gzip: true             // Compress the archive log files to save space
	            })
	        },
			{
				level: 'trace',
				type: 'raw',    // use 'raw' to get raw log record objects
				stream: ringbuffer
			}
		]
	}
}