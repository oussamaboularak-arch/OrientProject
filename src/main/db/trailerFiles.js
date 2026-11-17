const fs = require('fs');
const path = require('path');
const { app } = require('electron');

// Get the user data directory for file storage
function getFilesDirectory() {
  const userDataDir = app.getPath('userData');
  const filesDir = path.join(userDataDir, 'trailer_files');
  
  // Create directory if it doesn't exist
  if (!fs.existsSync(filesDir)) {
    fs.mkdirSync(filesDir, { recursive: true });
  }
  
  return filesDir;
}

// Get trailer file by trailer ID
function getTrailerFile(trailerId) {
  const db = global.db;
  if (!db) {
    throw new Error('Database not initialized');
  }
  
  try {
    const stmt = db.prepare(`
      SELECT id, trailer_id, file_name, file_path, file_size, mime_type, upload_date, created_at, updated_at
      FROM TrailerFiles 
      WHERE trailer_id = ?
    `);
    return stmt.get(trailerId);
  } catch (error) {
    console.error('Error getting trailer file:', error);
    throw error;
  }
}

// Get all trailer files
function getAllTrailerFiles() {
  const db = global.db;
  if (!db) {
    throw new Error('Database not initialized');
  }
  
  try {
    const stmt = db.prepare(`
      SELECT tf.*, t.plate
      FROM TrailerFiles tf
      JOIN Trailers t ON tf.trailer_id = t.id
      ORDER BY tf.upload_date DESC
    `);
    return stmt.all();
  } catch (error) {
    console.error('Error getting all trailer files:', error);
    throw error;
  }
}

// Upload trailer file
function uploadTrailerFile(trailerId, fileData) {
  const db = global.db;
  if (!db) {
    throw new Error('Database not initialized');
  }
  
  try {
    // Check if trailer already has a file
    const existingFile = getTrailerFile(trailerId);
    if (existingFile) {
      throw new Error('Trailer already has a file uploaded. Please delete the existing file first.');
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
    const fileName = `${trailerId}_${timestamp}_${fileData.originalName}`;
    const filePath = path.join(getFilesDirectory(), fileName);
    
    // Save file to disk
    fs.writeFileSync(filePath, Buffer.from(fileData.buffer));
    
    // Save file record to database
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      INSERT INTO TrailerFiles (trailer_id, file_name, file_path, file_size, mime_type, upload_date, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    const result = stmt.run(
      trailerId,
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
      trailer_id: trailerId,
      file_name: fileData.originalName,
      file_path: filePath,
      file_size: fileData.fileSize,
      mime_type: fileData.mimeType,
      upload_date: now,
      created_at: now,
      updated_at: now
    };
  } catch (error) {
    console.error('Error uploading trailer file:', error);
    throw error;
  }
}

// Delete trailer file
function deleteTrailerFile(trailerId) {
  const db = global.db;
  if (!db) {
    throw new Error('Database not initialized');
  }
  
  try {
    // Get file info before deletion
    const file = getTrailerFile(trailerId);
    if (!file) {
      throw new Error('No file found for this trailer');
    }
    
    // Delete file from disk
    if (fs.existsSync(file.file_path)) {
      fs.unlinkSync(file.file_path);
    }
    
    // Delete file record from database
    const stmt = db.prepare('DELETE FROM TrailerFiles WHERE trailer_id = ?');
    const result = stmt.run(trailerId);
    
    if (result.changes === 0) {
      throw new Error('Failed to delete file record');
    }
    
    return true;
  } catch (error) {
    console.error('Error deleting trailer file:', error);
    throw error;
  }
}

// Update trailer file
async function updateTrailerFile(trailerId, fileData) {
  const db = global.db;
  if (!db) {
    throw new Error('Database not initialized');
  }
  
  try {
    // Delete existing file first
    await deleteTrailerFile(trailerId);
    
    // Upload new file
    return await uploadTrailerFile(trailerId, fileData);
  } catch (error) {
    console.error('Error updating trailer file:', error);
    throw error;
  }
}

// Check if trailer has file
function trailerHasFile(trailerId) {
  const db = global.db;
  if (!db) {
    throw new Error('Database not initialized');
  }
  
  try {
    const stmt = db.prepare('SELECT COUNT(*) as count FROM TrailerFiles WHERE trailer_id = ?');
    const result = stmt.get(trailerId);
    return result.count > 0;
  } catch (error) {
    console.error('Error checking if trailer has file:', error);
    throw error;
  }
}

module.exports = {
  getTrailerFile,
  getAllTrailerFiles,
  uploadTrailerFile,
  deleteTrailerFile,
  updateTrailerFile,
  trailerHasFile,
  getFilesDirectory
};
