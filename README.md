# LogiksLog Server

A simple socket based high availability log server with socket + queue consumer based collection system.

#### Reason of creation of this project:
+ Socket based log server that can be used to log data into local office server
+ With Support for Queue Based failover system for high redudency

#### How to setup!
+ Download the zip file and unzip the folder.
+ CD into the folder.
+ Run npm install to install the requirments.
+ Create .env, put all required enviroment variables into this so that they can be available within the running process.
+ Copy config_sample.json to config.json, update the file according to requirements.
+ Start the process with `pm2 start`


Thank you
Bismay M
