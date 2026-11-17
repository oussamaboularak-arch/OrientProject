import React, { useState, useEffect, useContext } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AuthContext } from '../utils/AuthContext';
import { getTrucks } from '../models/Truck';
import { FaArrowLeft, FaTruck, FaGasPump, FaTachometerAlt, FaCalendarAlt } from 'react-icons/fa';

function TruckDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { auth } = useContext(AuthContext);
  const [truck, setTruck] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const loadTruck = async () => {
      try {
        setLoading(true);
        const trucks = await getTrucks();
        // Convert ID to number for comparison
        const truckId = typeof id === 'string' ? parseInt(id, 10) : id;
        const foundTruck = trucks.find(t => t.id === truckId);
        
        if (foundTruck) {
          console.log('Found truck:', foundTruck);
          setTruck(foundTruck);
        } else {
          console.error('Truck not found. ID:', id, 'Type:', typeof id);
          setError(`Truck with ID ${id} not found`);
        }
      } catch (err) {
        console.error('Error loading truck:', err);
        setError('Failed to load truck details: ' + (err.message || 'Unknown error'));
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      loadTruck();
    } else {
      setError('No truck ID provided');
      setLoading(false);
    }
  }, [id]);

  if (auth?.role !== 'admin' && auth?.role !== 'manager') {
    return (
      <div className="p-8">
        <h1 className="text-gray-800 text-3xl mb-2">Access Denied</h1>
        <p className="text-gray-600">You don't have permission to view this page.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8">
        <div className="bg-red-50 border-l-4 border-red-400 p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-red-700">{error}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center text-blue-600 hover:text-blue-800 mb-4"
        >
          <FaArrowLeft className="mr-2" /> Back to Trucks
        </button>
        
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Truck Details</h1>
          <p className="text-gray-600">Detailed information about the truck</p>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="px-6 py-5 border-b border-gray-200">
          <div className="flex items-center">
            <div className="flex-shrink-0 bg-blue-500 rounded-md p-3">
              <FaTruck className="h-6 w-6 text-white" />
            </div>
            <div className="ml-4">
              <h3 className="text-lg font-medium text-gray-900">{truck.truck_number}</h3>
              <p className="text-sm text-gray-500">{truck.model || 'No model specified'}</p>
            </div>
          </div>
        </div>

        <div className="px-6 py-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h4 className="text-sm font-medium text-gray-500 mb-4">Truck Information</h4>
              <dl className="space-y-4">
                <div className="bg-gray-50 px-4 py-3 rounded-lg">
                  <dt className="text-xs font-medium text-gray-500">Truck Number</dt>
                  <dd className="mt-1 text-sm text-gray-900">{truck.truck_number}</dd>
                </div>
                <div className="bg-gray-50 px-4 py-3 rounded-lg">
                  <dt className="text-xs font-medium text-gray-500">Model</dt>
                  <dd className="mt-1 text-sm text-gray-900">{truck.model || 'N/A'}</dd>
                </div>
                <div className="bg-gray-50 px-4 py-3 rounded-lg">
                  <dt className="text-xs font-medium text-gray-500">Status</dt>
                  <dd className="mt-1">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      truck.status === 'Active' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                    }`}>
                      {truck.status || 'Inactive'}
                    </span>
                  </dd>
                </div>
              </dl>
            </div>

            <div>
              <h4 className="text-sm font-medium text-gray-500 mb-4">Usage & Metrics</h4>
              <dl className="space-y-4">
                <div className="bg-gray-50 px-4 py-3 rounded-lg">
                  <div className="flex items-center">
                    <FaTachometerAlt className="h-4 w-4 text-gray-400 mr-2" />
                    <dt className="text-xs font-medium text-gray-500">Distance Traveled</dt>
                  </div>
                  <dd className="mt-1 text-sm text-gray-900">{truck.distance || 0} km</dd>
                </div>
                <div className="bg-gray-50 px-4 py-3 rounded-lg">
                  <div className="flex items-center">
                    <FaGasPump className="h-4 w-4 text-gray-400 mr-2" />
                    <dt className="text-xs font-medium text-gray-500">Fuel Expenses</dt>
                  </div>
                  <dd className="mt-1 text-sm text-gray-900">${truck.fuel_expenses || 0}</dd>
                </div>
                <div className="bg-gray-50 px-4 py-3 rounded-lg">
                  <div className="flex items-center">
                    <FaCalendarAlt className="h-4 w-4 text-gray-400 mr-2" />
                    <dt className="text-xs font-medium text-gray-500">Created At</dt>
                  </div>
                  <dd className="mt-1 text-sm text-gray-900">
                    {new Date(truck.createdAt).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </div>

      {/* Additional sections can be added here */}
      <div className="mt-8">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Recent Activity</h3>
        <div className="bg-white shadow overflow-hidden sm:rounded-md">
          <ul className="divide-y divide-gray-200">
            <li className="px-6 py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <div className="flex-shrink-0 h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center">
                    <FaTruck className="h-5 w-5 text-blue-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-900">Truck registered</p>
                    <p className="text-sm text-gray-500">
                      {new Date(truck.createdAt).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                      })}
                    </p>
                  </div>
                </div>
              </div>
            </li>
            {/* Add more activity items as needed */}
          </ul>
        </div>
      </div>
    </div>
  );
}

export default TruckDetails;
