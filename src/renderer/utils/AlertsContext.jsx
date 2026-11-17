import React, { createContext, useContext, useState, useEffect } from 'react';

const AlertsContext = createContext();

export const useAlerts = () => {
  const context = useContext(AlertsContext);
  if (!context) {
    throw new Error('useAlerts must be used within an AlertsProvider');
  }
  return context;
};

export const AlertsProvider = ({ children }) => {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAlerts();
    // Refresh alerts every 5 minutes
    const interval = setInterval(loadAlerts, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const loadAlerts = async () => {
    try {
      const [trucksResult, trailersResult] = await Promise.all([
        window.electronAPI.getTrucks(),
        window.electronAPI.getTrailers()
      ]);

      const trucks = trucksResult.success ? trucksResult.data : [];
      const trailers = trailersResult.success ? trailersResult.data : [];
      const alertsList = [];

      // Check for expiring documents in trucks
      trucks.forEach(truck => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const thirtyDaysFromNow = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);
        
        const scannerExp = truck.scanner_expiration_date ? new Date(truck.scanner_expiration_date) : null;
        const firstAidExp = truck.first_aid_kit_expiration_date ? new Date(truck.first_aid_kit_expiration_date) : null;
        const fireExtExp = truck.fire_extinguisher_expiration_date ? new Date(truck.fire_extinguisher_expiration_date) : null;

        if (scannerExp) {
          scannerExp.setHours(0, 0, 0, 0);
          if (scannerExp <= thirtyDaysFromNow) {
            const isExpired = scannerExp < today;
            alertsList.push({
              type: isExpired ? 'error' : 'warning',
              status: isExpired ? 'expired' : 'soon',
              message: `Truck ${truck.truck_number}: Scanner ${isExpired ? 'expired' : 'expires'} ${scannerExp.toLocaleDateString()}`,
              category: 'truck',
              id: `truck-${truck.id}-scanner`,
              expirationDate: scannerExp
            });
          }
        }
        if (firstAidExp) {
          firstAidExp.setHours(0, 0, 0, 0);
          if (firstAidExp <= thirtyDaysFromNow) {
            const isExpired = firstAidExp < today;
            alertsList.push({
              type: isExpired ? 'error' : 'warning',
              status: isExpired ? 'expired' : 'soon',
              message: `Truck ${truck.truck_number}: First aid kit ${isExpired ? 'expired' : 'expires'} ${firstAidExp.toLocaleDateString()}`,
              category: 'truck',
              id: `truck-${truck.id}-firstaid`,
              expirationDate: firstAidExp
            });
          }
        }
        if (fireExtExp) {
          fireExtExp.setHours(0, 0, 0, 0);
          if (fireExtExp <= thirtyDaysFromNow) {
            const isExpired = fireExtExp < today;
            alertsList.push({
              type: isExpired ? 'error' : 'warning',
              status: isExpired ? 'expired' : 'soon',
              message: `Truck ${truck.truck_number}: Fire extinguisher ${isExpired ? 'expired' : 'expires'} ${fireExtExp.toLocaleDateString()}`,
              category: 'truck',
              id: `truck-${truck.id}-fireext`,
              expirationDate: fireExtExp
            });
          }
        }
      });

      // Check for expiring documents in trailers
      trailers.forEach(trailer => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const thirtyDaysFromNow = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);
        
        const scannerExp = trailer.scanner_expiration_date ? new Date(trailer.scanner_expiration_date) : null;
        if (scannerExp) {
          scannerExp.setHours(0, 0, 0, 0);
          if (scannerExp <= thirtyDaysFromNow) {
            const isExpired = scannerExp < today;
            alertsList.push({
              type: isExpired ? 'error' : 'warning',
              status: isExpired ? 'expired' : 'soon',
              message: `Trailer ${trailer.plate}: Scanner ${isExpired ? 'expired' : 'expires'} ${scannerExp.toLocaleDateString()}`,
              category: 'trailer',
              id: `trailer-${trailer.id}-scanner`,
              expirationDate: scannerExp
            });
          }
        }
      });

      setAlerts(alertsList);
    } catch (error) {
      console.error('Error loading alerts:', error);
      setAlerts([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AlertsContext.Provider value={{ alerts, loading, refreshAlerts: loadAlerts }}>
      {children}
    </AlertsContext.Provider>
  );
};
