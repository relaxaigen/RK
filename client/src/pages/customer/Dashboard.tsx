import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import Navbar from '../../components/Navbar';
import './Customer.css';

interface Warranty {
  id: number;
  serialNumber: string;
  productImage: string;
  startDate: string;
  endDate: string;
  status: string;
  remainingDays: number;
  isExtended: boolean;
  extensionMonths: number;
  claimCount: number;
  latestClaimStatus: string;
}

const CustomerDashboard: React.FC = () => {
  const [warranties, setWarranties] = useState<Warranty[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchWarranties();
  }, []);

  const fetchWarranties = async () => {
    try {
      const response = await axios.get('/api/warranty/dashboard');
      setWarranties(response.data.warranties);
    } catch (error) {
      console.error('Failed to fetch warranties:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <>
        <Navbar />
        <div className="loading">Loading...</div>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="container">
        <div className="page-header">
          <h1 className="page-title">📦 My Warranties</h1>
          <Link to="/customer/activate-warranty" className="btn btn-primary">
            Activate New Warranty
          </Link>
        </div>

        {warranties.length === 0 ? (
          <div className="card">
            <p>No warranties found. Activate your first warranty to get started.</p>
          </div>
        ) : (
          <div className="warranties-grid">
            {warranties.map((warranty) => (
              <div key={warranty.id} className="card warranty-card">
                <div className="warranty-header">
                  <h3>Serial: {warranty.serialNumber}</h3>
                  <span className={`status-badge status-${warranty.status}`}>
                    {warranty.status.toUpperCase()}
                  </span>
                </div>
                {warranty.productImage && (
                  <img
                    src={warranty.productImage}
                    alt="Product"
                    className="product-image"
                  />
                )}
                <div className="warranty-info">
                  <p><strong>Start Date:</strong> {new Date(warranty.startDate).toLocaleDateString()}</p>
                  <p><strong>End Date:</strong> {new Date(warranty.endDate).toLocaleDateString()}</p>
                  <p><strong>Remaining Days:</strong> {warranty.remainingDays}</p>
                  {warranty.isExtended && (
                    <p><strong>Extended:</strong> +{warranty.extensionMonths} months</p>
                  )}
                  {warranty.latestClaimStatus && warranty.latestClaimStatus !== 'none' && (
                    <p><strong>Claim Status:</strong> {warranty.latestClaimStatus}</p>
                  )}
                </div>
                <div className="warranty-actions">
                  {warranty.status === 'active' && (
                    <>
                      <Link
                        to={`/customer/extend-warranty/${warranty.id}`}
                        className="btn btn-secondary"
                      >
                        Extend Warranty
                      </Link>
                      {warranty.claimCount === 0 && (
                        <Link
                          to={`/customer/submit-claim/${warranty.id}`}
                          className="btn btn-primary"
                        >
                          Submit Claim
                        </Link>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
};

export default CustomerDashboard;

