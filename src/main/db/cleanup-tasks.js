const { initDatabase, getDatabase } = require('./database');

async function cleanupOldTasks() {
  console.log('🧹 Cleaning up old Moroccan tasks...\n');
  
  try {
    initDatabase();
    const db = getDatabase();
    
    // Delete old Moroccan tasks (TRIP001-TRIP005)
    const deleted = db.prepare(`
      DELETE FROM Tasks 
      WHERE task_code IN ('TRIP001', 'TRIP002', 'TRIP003', 'TRIP004', 'TRIP005')
    `).run();
    
    console.log(`✓ Deleted ${deleted.changes} old tasks`);
    
    // Also remove any duplicate or Moroccan-sounding tasks
    const moroccanTasks = db.prepare(`
      SELECT id, task_code, task_name FROM Tasks 
      WHERE task_name LIKE '%Casablanca%' 
         OR task_name LIKE '%Rabat%' 
         OR task_name LIKE '%Tangier%'
         OR task_name LIKE '%Marrakech%'
         OR task_name LIKE '%Agadir%'
         OR task_name LIKE '%Fes%'
         OR task_name LIKE '%Meknes%'
    `).all();
    
    if (moroccanTasks.length > 0) {
      for (const task of moroccanTasks) {
        db.prepare('DELETE FROM Tasks WHERE id = ?').run(task.id);
        console.log(`✓ Deleted: ${task.task_name} (${task.task_code})`);
      }
    }
    
    console.log('\n✅ Cleanup complete! All Moroccan tasks have been removed.');
    console.log('\n📊 Current tasks in database:');
    const remainingTasks = db.prepare('SELECT task_code, task_name FROM Tasks ORDER BY id').all();
    remainingTasks.forEach(task => {
      console.log(`   • ${task.task_name} (${task.task_code})`);
    });
    
  } catch (error) {
    console.error('Error during cleanup:', error);
    throw error;
  }
}

// Run if called directly
if (require.main === module) {
  cleanupOldTasks()
    .then(() => {
      console.log('\n✨ You can now run "npm run populate-db" to add more tasks if needed.\n');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Fatal error:', error);
      process.exit(1);
    });
}

module.exports = { cleanupOldTasks };
