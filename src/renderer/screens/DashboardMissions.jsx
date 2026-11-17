import React, { useState, useEffect } from 'react';
import { DataGrid } from '@mui/x-data-grid';
import { formatAmount, formatWeight } from '../utils/formatters';

function DashboardMissions({ missionsData }) {
  const [taskTrackings, setTaskTrackings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTaskTrackings();
  }, []);

  const loadTaskTrackings = async () => {
    try {
      const result = await window.electronAPI.getAllTaskTrackings();
      if (result.success) {
        // Sort by newest first (date, then ID)
        const sortedData = result.data.sort((a, b) => {
          // First compare dates (newest first)
          const aDate = a.date ? new Date(a.date) : new Date(0);
          const bDate = b.date ? new Date(b.date) : new Date(0);
          
          if (aDate.getTime() !== bDate.getTime()) {
            return bDate.getTime() - aDate.getTime();
          }
          
          // If dates are equal, compare IDs (highest first)
          return b.id - a.id;
        });
        setTaskTrackings(sortedData);
      }
    } catch (error) {
      console.error('Error loading task trackings:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "-";
    return new Date(dateString).toLocaleDateString();
  };

  // TaskTracking columns
  const taskTrackingColumns = [
    {
      field: 'date',
      headerName: 'Date',
      width: 120,
      valueGetter: (value, row) => row.date ? formatDate(row.date) : 'N/A',
    },
    {
      field: 'driver_name',
      headerName: 'Driver',
      width: 150,
      valueGetter: (value, row) => row.driver_name || 'N/A',
    },
    {
      field: 'truck_number',
      headerName: 'Truck',
      width: 150,
      renderCell: (params) => (
        <div>
          <div className="font-medium">{params.row.truck_number || 'N/A'}</div>
          {params.row.truck_model && (
            <div className="text-gray-500 text-xs">{params.row.truck_model}</div>
          )}
        </div>
      ),
    },
    {
      field: 'task_code',
      headerName: 'Task Code',
      width: 120,
      valueGetter: (value, row) => row.task_code || 'N/A',
    },
    {
      field: 'task_name',
      headerName: 'Task',
      width: 200,
      valueGetter: (value, row) => row.task_name || 'N/A',
    },
    {
      field: 'notes',
      headerName: 'Note',
      minWidth: 200,
      flex: 1,
      valueGetter: (value, row) => row.notes || '',
    },
  ];

  const taskTrackingRows = taskTrackings.map((tracking, index) => ({
    ...tracking,
    id: tracking.id || `tracking-${index}`,
  }));
  const missionColumns = [
    { field: 'driver', headerName: 'Driver', width: 150 },
    { field: 'truck', headerName: 'Truck', width: 120 },
    { field: 'startDate', headerName: 'Start Date', width: 120 },
    { field: 'endDate', headerName: 'End Date', width: 120 },
    { 
      field: 'status', 
      headerName: 'Status', 
      width: 120,
      renderCell: (params) => (
        <span className={params.value === 'Active' ? 'text-blue-600' : 'text-green-600'}>
          {params.value}
        </span>
      )
    },
    { field: 'duration', headerName: 'Duration', width: 120 },
    { field: 'tasksCount', headerName: 'Tasks', width: 100 },
    { field: 'weight', headerName: 'Total Weight', width: 120, renderCell: (params) => formatWeight(params.value) + ' T' },
    { 
      field: 'revenue', 
      headerName: 'Revenue', 
      width: 150,
      renderCell: (params) => formatAmount(params.value)
    }
  ];

  return (
    <div className="space-y-6">
      {/* TaskTracking Table */}
      <div className="bg-white border border-gray-200 rounded-lg">
        <div className="p-4 border-b border-gray-200">
          <h2 className="text-gray-800 text-xl font-semibold">Task Tracking</h2>
        </div>
        {loading ? (
          <div className="flex justify-center items-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-500"></div>
            <span className="ml-3 text-gray-600">Loading task trackings...</span>
          </div>
        ) : taskTrackingRows.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500 text-lg">No task trackings found.</p>
          </div>
        ) : (
          <div style={{ width: '100%', height: 'calc(100vh - 320px)' }}>
            <DataGrid
              rows={taskTrackingRows}
              columns={taskTrackingColumns}
              loading={loading}
              disableRowSelectionOnClick
              initialState={{
                pagination: { paginationModel: { page: 0, pageSize: 100 } },
                columns: {
                  columnVisibilityModel: {
                    id: false,
                  },
                },
              }}
              pageSizeOptions={[100]}
            sx={{
              '& .MuiDataGrid-root': {
                backgroundColor: '#FDFDFD',
                border: 'none',
              },
              '& .MuiDataGrid-main': {
                backgroundColor: '#FDFDFD',
              },
              '& .MuiDataGrid-columnHeaders': {
                backgroundColor: '#F4F4F4',
                borderBottom: '2px solid #9CA3AF',
                fontSize: '14px',
                fontWeight: '600',
                color: '#374151',
              },
              '& .MuiDataGrid-columnHeader': {
                backgroundColor: '#F4F4F4',
                '&:focus': {
                  outline: 'none',
                },
              },
              '& .MuiDataGrid-row': {
                cursor: 'default',
                transition: 'background-color 0.2s ease',
              },
              '& .MuiDataGrid-footerContainer': {
                color: '#D1D5DB',
                backgroundColor: '#F4F4F4',
              },
              '& .MuiDataGrid-row:hover': {
                backgroundColor: '#f9fafb',
              },
              '& .MuiDataGrid-cell': {
                fontSize: '14px',
                borderBottom: '1px solid #E5E7EB',
              },
              '& .MuiDataGrid-cell:focus': {
                outline: 'none',
              },
            }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default DashboardMissions;


