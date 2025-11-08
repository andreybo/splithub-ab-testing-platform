import React, { useState } from 'react';
import Button from '../ui/Button'; // Ensure path is correct
import toast from 'react-hot-toast';

function ImpressionsForm({ project_id, onImpressionsPurchased }) {
  const [packagesToBuy, setPackagesToBuy] = useState(1); // Default value is 1 package (1000 impressions)

  const handlePackagesChange = (event) => {
    const value = parseInt(event.target.value, 10);
    setPackagesToBuy(value);
  };

  const handleSubmit = () => {
    const impressionsToBuy = packagesToBuy * 20000;
    if (impressionsToBuy < 20000 || impressionsToBuy > 20000000) {
      toast.error("Impressions must be between 20,000 and 20,000,000");
    } else {
        window.location.href = `/buy-impressions?project_id=${project_id}&impressions=${impressionsToBuy}`;
    }
  };

  return (
    <div>
      <label htmlFor="packagesToBuy" className="block text-sm font-medium text-gray-700">
        Packages to Buy (each package = 20000 impressions)
      </label>
      <input
        type="number"
        id="packagesToBuy"
        label="Packages to buy"
        value={packagesToBuy}
        onChange={handlePackagesChange}
        min="1"
        max="1000"
        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
      />
      <p className="mt-2">Amount of impressions: {packagesToBuy*20000}</p>
      <p>Cost: ${(packagesToBuy).toFixed(2)} USD</p>
      <Button onClick={handleSubmit} className="mt-4 bg-green-500 border-green-500 hover:bg-green-700 text-white py-2 px-4 rounded">
        Proceed to Checkout
      </Button>
    </div>
  );
}

export default ImpressionsForm;
