/**
 * Utility functions for formatting values
 */

/**
 * Formats an amount as currency with Algerian Dinar
 * @param {number} amount - The amount to format
 * @returns {string} - Formatted amount string
 */
export const formatAmount = (amount) => {
  if (amount === null || amount === undefined || isNaN(amount)) {
    return '0.00';
  }
  return new Intl.NumberFormat('fr-MA', {
    style: 'currency',
    currency: 'DZD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amount).replace('DZD', '').trim();
};

/**
 * Formats a number with specified decimal places
 * @param {number} value - The number to format
 * @param {number} decimals - Number of decimal places (default: 2)
 * @returns {string} - Formatted number string
 */
export const formatNumber = (value, decimals = 2) => {
  if (value === null || value === undefined || isNaN(value)) {
    return `0.${'0'.repeat(decimals)}`;
  }
  return value.toFixed(decimals);
};

/**
 * Formats currency for display (alias for formatAmount)
 * @param {number} amount - The amount to format
 * @returns {string} - Formatted currency string
 */
export const formatCurrency = formatAmount;

/**
 * Formats weight with ton unit (3 decimal places)
 * @param {number} weight - The weight to format
 * @returns {string} - Formatted weight string
 */
export const formatWeight = (weight) => {
  if (weight === null || weight === undefined || isNaN(weight)) {
    return '0.000';
  }
  return `${formatNumber(weight, 3)}`;
};

/**
 * Formats weight with 3 decimal places (alias for formatWeight)
 * @param {number} weight - The weight to format
 * @returns {string} - Formatted weight string
 */
export const formatWeight3 = formatWeight;
