const fs = require('fs');
const path = require('path');
const { app } = require('electron');

// Get the user data directory for file storage
function getFilesDirectory() {
  const userDataDir = app.getPath('userData');
  const filesDir = path.join(userDataDir, 'driver_files');
  
  // Create directory if it doesn't exist
  if (!fs.existsSync(filesDir)) {
    fs.mkdirSync(filesDir, { recursive: true });
  }
  
  return filesDir;
}

// Get driver file by driver ID
function getDriverFile(driverId) {
  const db = global.db;
  if (!db) {
    throw new Error('Database not initialized');
  }
  
  try {
    const stmt = db.prepare(`
      SELECT id, driver_id, file_name, file_path, file_size, mime_type, upload_date, created_at, updated_at
      FROM DriverFiles 
      WHERE driver_id = ?
    `);
    return stmt.get(driverId);
  } catch (error) {
    console.error('Error getting driver file:', error);
    throw error;
  }
}

// Get all driver files
function getAllDriverFiles() {
  const db = global.db;
  if (!db) {
    throw new Error('Database not initialized');
  }
  
  try {
    const stmt = db.prepare(`
      SELECT df.*, d.driver_name
      FROM DriverFiles df
      JOIN Drivers d ON df.driver_id = d.id
      ORDER BY df.upload_date DESC
    `);
    return stmt.all();
  } catch (error) {
    console.error('Error getting all driver files:', error);
    throw error;
  }
}

// Upload driver file
function uploadDriverFile(driverId, fileData) {
  const db = global.db;
  if (!db) {
    throw new Error('Database not initialized');
  }
  
  try {
    // Check if driver already has a file
    const existingFile = getDriverFile(driverId);
    if (existingFile) {
      throw new Error('Driver already has a file uploaded. Please delete the existing file first.');
    }
    
    // Validate file type (PDF only)
    if (fileData.mimeType !== 'application/pdf') {
      throw new Error('Only PDF files are allowed');
    }
    
    // Validate file size (max 10MB)
    const maxSize = 10 * 1024 * 1024; // 10MB in bytes
    if (fileData.fileSize > maxSize) {
      throw new Error('File size must be less than 10MB');
    }
    
    // Generate unique file name
    const timestamp = Date.now();
    const fileName = `${driverId}_${timestamp}_${fileData.originalName}`;
    const filePath = path.join(getFilesDirectory(), fileName);
    
    // Save file to disk
    fs.writeFileSync(filePath, Buffer.from(fileData.buffer));
    
    // Save file record to database
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      INSERT INTO DriverFiles (driver_id, file_name, file_path, file_size, mime_type, upload_date, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    const result = stmt.run(
      driverId,
      fileData.originalName,
      filePath,
      fileData.fileSize,
      fileData.mimeType,
      now,
      now,
      now
    );
    
    return {
      id: result.lastInsertRowid,
      driver_id: driverId,
      file_name: fileData.originalName,
      file_path: filePath,
      file_size: fileData.fileSize,
      mime_type: fileData.mimeType,
      upload_date: now,
      created_at: now,
      updated_at: now
    };
  } catch (error) {
    console.error('Error uploading driver file:', error);
    throw error;
  }
}

// Delete driver file
function deleteDriverFile(driverId) {
  const db = global.db;
  if (!db) {
    throw new Error('Database not initialized');
  }
  
  try {
    // Get file info before deletion
    const file = getDriverFile(driverId);
    if (!file) {
      throw new Error('No file found for this driver');
    }
    
    // Delete file from disk
    if (fs.existsSync(file.file_path)) {
      fs.unlinkSync(file.file_path);
    }
    
    // Delete file record from database
    const stmt = db.prepare('DELETE FROM DriverFiles WHERE driver_id = ?');
    const result = stmt.run(driverId);
    
    if (result.changes === 0) {
      throw new Error('Failed to delete file record');
    }
    
    return true;
  } catch (error) {
    console.error('Error deleting driver file:', error);
    throw error;
  }
}

// Update driver file
async function updateDriverFile(driverId, fileData) {
  const db = global.db;
  if (!db) {
    throw new Error('Database not initialized');
  }
  
  try {
    // Delete existing file first
    await deleteDriverFile(driverId);
    
    // Upload new file
    return await uploadDriverFile(driverId, fileData);
  } catch (error) {
    console.error('Error updating driver file:', error);
    throw error;
  }
}

// Check if driver has file
function driverHasFile(driverId) {
  const db = global.db;
  if (!db) {
    throw new Error('Database not initialized');
  }
  
  try {
    const stmt = db.prepare('SELECT COUNT(*) as count FROM DriverFiles WHERE driver_id = ?');
    const result = stmt.get(driverId);
    return result.count > 0;
  } catch (error) {
    console.error('Error checking if driver has file:', error);
    throw error;
  }
}

module.exports = {
  getDriverFile,
  getAllDriverFiles,
  uploadDriverFile,
  deleteDriverFile,
  updateDriverFile,
  driverHasFile,
  getFilesDirectory
};
