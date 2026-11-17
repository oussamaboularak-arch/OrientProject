import React, { useMemo, useState } from 'react';
import { FaPlus, FaSearch } from 'react-icons/fa';
import { formatCurrency, formatDate, getDaysUntil, useContracts } from '../utils/ContractsContext';

const EMPTY_CONTRACT = {
  customer: '',
  reference: '',
  type: '',
  startDate: '',
  endDate: '',
  value: '',
  owner: '',
  status: 'Actif',
  notes: ''
};

const STATUS_OPTIONS = ['Actif', 'À valider', 'À renouveler', 'Terminé'];

function Contracts() {
  const { contracts, saveContract } = useContracts();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Tous les statuts');
  const [showForm, setShowForm] = useState(false);
  const [editingContract, setEditingContract] = useState(null);
  const [formData, setFormData] = useState(EMPTY_CONTRACT);
  const [formError, setFormError] = useState('');

  const filteredContracts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('fr');
    return contracts.filter((contract) => {
      const matchesSearch = !query || [
        contract.id,
        contract.customer,
        contract.reference,
        contract.type,
        contract.owner
      ].some((value) => value?.toLocaleLowerCase('fr').includes(query));
      return matchesSearch && (statusFilter === 'Tous les statuts' || contract.status === statusFilter);
    });
  }, [contracts, search, statusFilter]);

  const openNewContract = () => {
    setEditingContract(null);
    setFormData(EMPTY_CONTRACT);
    setFormError('');
    setShowForm(true);
  };

  const openEditContract = (contract) => {
    setEditingContract(contract);
    setFormData({ ...contract, value: String(contract.value) });
    setFormError('');
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingContract(null);
    setFormError('');
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const value = Number(formData.value);
    if (!formData.customer.trim() || !formData.reference.trim() || !formData.startDate || !formData.endDate) {
      setFormError('Veuillez renseigner le client, la référence et les dates du contrat.');
      return;
    }
    if (formData.endDate <= formData.startDate) {
      setFormError('La date de fin doit être postérieure à la date de début.');
      return;
    }
    if (!Number.isFinite(value) || value <= 0) {
      setFormError('Le montant doit être supérieur à zéro.');
      return;
    }

    saveContract({
      ...formData,
      id: editingContract?.id || `CTR-${new Date().getFullYear()}-${Date.now()}`,
      customer: formData.customer.trim(),
      reference: formData.reference.trim(),
      value
    });
    closeForm();
  };

  const activeCount = contracts.filter((contract) => contract.status === 'Actif').length;
  const totalValue = contracts.reduce((total, contract) => total + Number(contract.value || 0), 0);
  const expiringCount = contracts.filter((contract) => {
    const days = getDaysUntil(contract.endDate);
    return contract.status === 'Actif' && days >= 0 && days <= 30;
  }).length;

  return (
    <div className="space-y-6 p-4 md:p-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Gestion des contrats</h1>
          <p className="mt-1 text-sm text-gray-500">Suivez les contrats et leurs échéances.</p>
        </div>
        <button
          type="button"
          onClick={openNewContract}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 font-semibold text-white transition hover:bg-indigo-700"
        >
          <FaPlus aria-hidden="true" /> Nouveau contrat
        </button>
      </header>

      <section className="grid gap-4 sm:grid-cols-3" aria-label="Résumé des contrats">
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Contrats actifs</p>
          <p className="mt-2 text-2xl font-bold text-gray-800">{activeCount}</p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Valeur totale</p>
          <p className="mt-2 text-2xl font-bold text-gray-800">{formatCurrency(totalValue)}</p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">À échéance sous 30 jours</p>
          <p className="mt-2 text-2xl font-bold text-amber-600">{expiringCount}</p>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-gray-200 p-4 sm:flex-row">
          <label className="relative flex-1">
            <FaSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
            <span className="sr-only">Rechercher un contrat</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher par client, référence ou responsable..."
              className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </label>
          <label>
            <span className="sr-only">Filtrer par statut</span>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 sm:w-48"
            >
              <option>Tous les statuts</option>
              {Array.from(new Set([...STATUS_OPTIONS, ...contracts.map((contract) => contract.status)])).map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Référence / Client</th>
                <th scope="col" className="px-4 py-3 font-semibold">Type</th>
                <th scope="col" className="px-4 py-3 font-semibold">Période</th>
                <th scope="col" className="px-4 py-3 font-semibold">Valeur</th>
                <th scope="col" className="px-4 py-3 font-semibold">Responsable</th>
                <th scope="col" className="px-4 py-3 font-semibold">Statut</th>
                <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredContracts.map((contract) => (
                <tr key={contract.id} className="hover:bg-gray-50">
                  <td className="whitespace-nowrap px-4 py-3">
                    <p className="font-semibold text-gray-800">{contract.reference}</p>
                    <p className="mt-0.5 text-gray-500">{contract.customer}</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-gray-600">{contract.type}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                    {formatDate(contract.startDate)} – {formatDate(contract.endDate)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-medium text-gray-800">{formatCurrency(contract.value)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-gray-600">{contract.owner}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                      contract.status === 'Actif' ? 'bg-green-50 text-green-700' :
                      contract.status === 'À renouveler' ? 'bg-amber-50 text-amber-700' :
                      contract.status === 'À valider' ? 'bg-blue-50 text-blue-700' :
                      'bg-gray-100 text-gray-600'
                    }`}>
                      {contract.status}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openEditContract(contract)}
                      className="font-semibold text-indigo-600 hover:text-indigo-800"
                    >
                      Modifier
                    </button>
                  </td>
                </tr>
              ))}
              {filteredContracts.length === 0 && (
                <tr>
                  <td colSpan="7" className="px-4 py-10 text-center text-gray-500">
                    Aucun contrat ne correspond à votre recherche.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="border-t border-gray-100 px-4 py-3 text-xs text-gray-500">
          {filteredContracts.length} contrat{filteredContracts.length !== 1 ? 's' : ''}
        </p>
      </section>

      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeForm();
          }}
        >
          <section role="dialog" aria-modal="true" aria-labelledby="contract-form-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <h2 id="contract-form-title" className="text-xl font-bold text-gray-800">
              {editingContract ? 'Modifier le contrat' : 'Nouveau contrat'}
            </h2>
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium text-gray-700">
                  Client *
                  <input required value={formData.customer} onChange={(event) => setFormData({ ...formData, customer: event.target.value })} className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 font-normal" />
                </label>
                <label className="text-sm font-medium text-gray-700">
                  Référence *
                  <input required value={formData.reference} onChange={(event) => setFormData({ ...formData, reference: event.target.value })} className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 font-normal" />
                </label>
                <label className="text-sm font-medium text-gray-700">
                  Type de contrat
                  <input value={formData.type} onChange={(event) => setFormData({ ...formData, type: event.target.value })} className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 font-normal" />
                </label>
                <label className="text-sm font-medium text-gray-700">
                  Responsable
                  <input value={formData.owner} onChange={(event) => setFormData({ ...formData, owner: event.target.value })} className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 font-normal" />
                </label>
                <label className="text-sm font-medium text-gray-700">
                  Date de début *
                  <input required type="date" value={formData.startDate} onChange={(event) => setFormData({ ...formData, startDate: event.target.value })} className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 font-normal" />
                </label>
                <label className="text-sm font-medium text-gray-700">
                  Date de fin *
                  <input required type="date" value={formData.endDate} onChange={(event) => setFormData({ ...formData, endDate: event.target.value })} className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 font-normal" />
                </label>
                <label className="text-sm font-medium text-gray-700">
                  Valeur (MAD) *
                  <input required type="number" min="0.01" step="0.01" value={formData.value} onChange={(event) => setFormData({ ...formData, value: event.target.value })} className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 font-normal" />
                </label>
                <label className="text-sm font-medium text-gray-700">
                  Statut
                  <select value={formData.status} onChange={(event) => setFormData({ ...formData, status: event.target.value })} className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 font-normal">
                    {STATUS_OPTIONS.map((status) => <option key={status}>{status}</option>)}
                  </select>
                </label>
              </div>
              <label className="block text-sm font-medium text-gray-700">
                Notes
                <textarea rows="3" value={formData.notes} onChange={(event) => setFormData({ ...formData, notes: event.target.value })} className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 font-normal" />
              </label>
              {formError && <p role="alert" className="text-sm text-red-600">{formError}</p>}
              <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
                <button type="button" onClick={closeForm} className="rounded-lg border border-gray-300 px-4 py-2 font-medium text-gray-700 hover:bg-gray-50">Annuler</button>
                <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700">Enregistrer</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

export default Contracts;
