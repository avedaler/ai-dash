#!/usr/bin/expect -f
set timeout [lindex $argv 0]
set cmd [lindex $argv 1]
spawn ssh -o StrictHostKeyChecking=no root@206.189.45.202 $cmd
expect {
    "password:" { send "Nikdal@1905NN\r"; exp_continue }
    eof { }
}
foreach {pid spawnid os_error_flag value} [wait] break
exit $value
