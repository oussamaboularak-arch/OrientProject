import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

const ContractsContext = createContext(null);
const STORAGE_KEY = 'orient_trans_contracts';

const seedContracts = [
  { id: 'CTR-2026-041', customer: 'Groupe Atlas Distribution', reference: 'ATD-LOG-2026', type: 'Transport régulier', startDate: '2025-01-01', endDate: '2026-12-15', value: 286000, owner: 'S. El Amrani', status: 'Actif', notes: 'Liaisons quotidiennes entre Casablanca, Rabat et Tanger.' },
  { id: 'CTR-2026-038', customer: 'Maroc Industrie SA', reference: 'MI-TR-0842', type: 'Affrètement', startDate: '2025-06-01', endDate: '2026-11-28', value: 198500, owner: 'N. Berrada', status: 'À valider', notes: 'Renouvellement en attente de validation de la direction.' },
  { id: 'CTR-2026-035', customer: 'Fresh Market Maroc', reference: 'FMM-FROID-019', type: 'Transport frigorifique', startDate: '2024-12-01', endDate: '2026-12-02', value: 342000, owner: 'A. Lahlou', status: 'Actif', notes: 'Flotte dédiée avec suivi de température.' },
  { id: 'CTR-2026-031', customer: 'Céramique du Nord', reference: 'CDN-2025-117', type: 'Transport régulier', startDate: '2025-03-15', endDate: '2027-03-14', value: 176000, owner: 'M. Alaoui', status: 'Actif', notes: 'Deux rotations par semaine au départ de Tétouan.' },
  { id: 'CTR-2026-027', customer: 'PharmaLogistique', reference: 'PL-SEC-2026', type: 'Transport sécurisé', startDate: '2026-01-01', endDate: '2027-01-01', value: 412000, owner: 'S. El Amrani', status: 'À valider', notes: 'Contrat soumis à la revue annuelle des assurances.' },
  { id: 'CTR-2026-022', customer: 'BatiPro Construction', reference: 'BPC-MAT-554', type: 'Transport de matériaux', startDate: '2025-09-01', endDate: '2026-12-20', value: 224000, owner: 'Y. Tazi', status: 'Actif', notes: 'Livraison de matériaux sur les chantiers de la région.' },
  { id: 'CTR-2026-018', customer: 'ÉlectroCasa', reference: 'EC-DIST-3008', type: 'Distribution', startDate: '2025-11-01', endDate: '2027-10-31', value: 315000, owner: 'N. Berrada', status: 'Actif', notes: 'Distribution régionale avec preuve de livraison.' },
  { id: 'CTR-2026-012', customer: 'Coopérative Souss', reference: 'CS-AGRI-061', type: 'Transport frigorifique', startDate: '2025-02-01', endDate: '2026-11-22', value: 154000, owner: 'A. Lahlou', status: 'À renouveler', notes: 'Renouvellement à confirmer avant la prochaine campagne.' },
  { id: 'CTR-2026-009', customer: 'Textiles du Maroc', reference: 'TDM-EXP-442', type: 'Transport international', startDate: '2025-04-01', endDate: '2026-11-19', value: 267000, owner: 'M. Alaoui', status: 'À renouveler', notes: 'Couverture export vers l’Espagne et le Portugal.' },
  { id: 'CTR-2026-004', customer: 'Minoteries du Centre', reference: 'MDC-LOG-2026', type: 'Transport régulier', startDate: '2026-01-01', endDate: '2026-11-30', value: 132000, owner: 'Y. Tazi', status: 'Actif', notes: 'Collecte et distribution hebdomadaires.' }
];

function readContracts() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : seedContracts;
  } catch {
    return seedContracts;
  }
}

export function ContractsProvider({ children }) {
  const [contracts, setContracts] = useState(readContracts);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(contracts));
    } catch (error) {
      console.error('Unable to save local contracts:', error);
    }
  }, [contracts]);

  const value = useMemo(() => ({
    contracts,
    saveContract: (contract) => setContracts((current) => {
      const exists = current.some((item) => item.id === contract.id);
      return exists
        ? current.map((item) => item.id === contract.id ? contract : item)
        : [contract, ...current];
    })
  }), [contracts]);

  return <ContractsContext.Provider value={value}>{children}</ContractsContext.Provider>;
}

export function useContracts() {
  const context = useContext(ContractsContext);
  if (!context) throw new Error('useContracts must be used within ContractsProvider');
  return context;
}

export function getDaysUntil(date) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${date}T00:00:00`);
  return Math.ceil((target - today) / 86400000);
}

export function formatDate(date) {
  return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${date}T00:00:00`));
}

export function formatCurrency(value) {
  return new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD', maximumFractionDigits: 0 }).format(value);
}
