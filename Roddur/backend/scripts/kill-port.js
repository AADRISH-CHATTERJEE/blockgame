#!/usr/bin/env node

/**
 * Kill Port Utility
 * 
 * This script helps kill processes running on a specific port
 * Usage: node scripts/kill-port.js [port]
 */

const { exec } = require('child_process');
const port = process.argv[2] || '3000';

console.log(`🔍 Looking for processes on port ${port}...`);

exec(`netstat -ano | findstr :${port}`, (error, stdout, stderr) => {
  if (error) {
    console.log(`✅ No processes found on port ${port}`);
    return;
  }

  const lines = stdout.trim().split('\n');
  const pids = new Set();

  lines.forEach(line => {
    const parts = line.trim().split(/\s+/);
    if (parts.length >= 5) {
      const pid = parts[4];
      if (pid && pid !== '0') {
        pids.add(pid);
      }
    }
  });

  if (pids.size === 0) {
    console.log(`✅ No processes found on port ${port}`);
    return;
  }

  console.log(`🔍 Found ${pids.size} process(es) on port ${port}:`);
  pids.forEach(pid => console.log(`   - PID: ${pid}`));

  console.log(`\n🛑 Killing processes...`);
  
  pids.forEach(pid => {
    exec(`taskkill /PID ${pid} /F`, (killError, killStdout, killStderr) => {
      if (killError) {
        console.error(`❌ Failed to kill PID ${pid}:`, killError.message);
      } else {
        console.log(`✅ Killed PID ${pid}`);
      }
    });
  });
});





