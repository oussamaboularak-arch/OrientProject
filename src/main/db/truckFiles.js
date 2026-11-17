const fs = require('fs');
const path = require('path');
const { app } = require('electron');

// Get the user data directory for file storage
function getFilesDirectory() {
  const userDataDir = app.getPath('userData');
  const filesDir = path.join(userDataDir, 'truck_files');
  
  // Create directory if it doesn't exist
  if (!fs.existsSync(filesDir)) {
    fs.mkdirSync(filesDir, { recursive: true });
  }
  
  return filesDir;
}

// Get truck file by truck ID
function getTruckFile(truckId) {
  const db = global.db;
  if (!db) {
    throw new Error('Database not initialized');
  }
  
  try {
    const stmt = db.prepare(`
      SELECT id, truck_id, file_name, file_path, file_size, mime_type, upload_date, created_at, updated_at
      FROM TruckFiles 
      WHERE truck_id = ?
    `);
    return stmt.get(truckId);
  } catch (error) {
    console.error('Error getting truck file:', error);
    throw error;
  }
}

// Get all truck files
function getAllTruckFiles() {
  const db = global.db;
  if (!db) {
    throw new Error('Database not initialized');
  }
  
  try {
    const stmt = db.prepare(`
      SELECT tf.*, t.truck_number
      FROM TruckFiles tf
      JOIN Trucks t ON tf.truck_id = t.id
      ORDER BY tf.upload_date DESC
    `);
    return stmt.all();
  } catch (error) {
    console.error('Error getting all truck files:', error);
    throw error;
  }
}

// Upload truck file
function uploadTruckFile(truckId, fileData) {
  const db = global.db;
  if (!db) {
    throw new Error('Database not initialized');
  }
  
  try {
    // Check if truck already has a file
    const existingFile = getTruckFile(truckId);
    if (existingFile) {
      throw new Error('Truck already has a file uploaded. Please delete the existing file first.');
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
    const fileName = `${truckId}_${timestamp}_${fileData.originalName}`;
    const filePath = path.join(getFilesDirectory(), fileName);
    
    // Save file to disk
    fs.writeFileSync(filePath, Buffer.from(fileData.buffer));
    
    // Save file record to database
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      INSERT INTO TruckFiles (truck_id, file_name, file_path, file_size, mime_type, upload_date, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    const result = stmt.run(
      truckId,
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
      truck_id: truckId,
      file_name: fileData.originalName,
      file_path: filePath,
      file_size: fileData.fileSize,
      mime_type: fileData.mimeType,
      upload_date: now,
      created_at: now,
      updated_at: now
    };
  } catch (error) {
    console.error('Error uploading truck file:', error);
    throw error;
  }
}

// Delete truck file
function deleteTruckFile(truckId) {
  const db = global.db;
  if (!db) {
    throw new Error('Database not initialized');
  }
  
  try {
    // Get file info before deletion
    const file = getTruckFile(truckId);
    if (!file) {
      throw new Error('No file found for this truck');
    }
    
    // Delete file from disk
    if (fs.existsSync(file.file_path)) {
      fs.unlinkSync(file.file_path);
    }
    
    // Delete file record from database
    const stmt = db.prepare('DELETE FROM TruckFiles WHERE truck_id = ?');
    const result = stmt.run(truckId);
    
    if (result.changes === 0) {
      throw new Error('Failed to delete file record');
    }
    
    return true;
  } catch (error) {
    console.error('Error deleting truck file:', error);
    throw error;
  }
}

// Update truck file
async function updateTruckFile(truckId, fileData) {
  const db = global.db;
  if (!db) {
    throw new Error('Database not initialized');
  }
  
  try {
    // Delete existing file first
    await deleteTruckFile(truckId);
    
    // Upload new file
    return await uploadTruckFile(truckId, fileData);
  } catch (error) {
    console.error('Error updating truck file:', error);
    throw error;
  }
}

// Check if truck has file
function truckHasFile(truckId) {
  const db = global.db;
  if (!db) {
    throw new Error('Database not initialized');
  }
  
  try {
    const stmt = db.prepare('SELECT COUNT(*) as count FROM TruckFiles WHERE truck_id = ?');
    const result = stmt.get(truckId);
    return result.count > 0;
  } catch (error) {
    console.error('Error checking if truck has file:', error);
    throw error;
  }
}

module.exports = {
  getTruckFile,
  getAllTruckFiles,
  uploadTruckFile,
  deleteTruckFile,
  updateTruckFile,
  truckHasFile,
  getFilesDirectory
};

