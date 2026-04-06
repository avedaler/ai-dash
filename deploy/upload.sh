#!/usr/bin/expect -f
set timeout 300
spawn rsync -avz --exclude node_modules --exclude __pycache__ --exclude .next --exclude venv --exclude "*.db" --exclude .git -e "ssh -o StrictHostKeyChecking=no" /Users/dalerave/Claude/AI\ DASH/ root@206.189.45.202:/opt/aidash/
expect {
    "password:" { send "Nikdal@1905NN\r"; exp_continue }
    eof { }
}
foreach {pid spawnid os_error_flag value} [wait] break
exit $value
