import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Navbar from '../../components/Navbar';
import './Admin.css';

interface Warranty {
  id: number;
  user_id: number;
  order_id: string;
  serial_number: string;
  product_image: string;
  product_cost: number;
  warranty_duration: number;
  payment_amount: number;
  start_date: string;
  end_date: string;
  status: string;
  is_extended: boolean;
  extension_months: number;
  user_mobile: string;
}

interface WarrantyDetails {
  warranty: Warranty;
}

const AdminWarranties: React.FC = () => {
  const [warranties, setWarranties] = useState<Warranty[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('all');
  const [selectedWarranty, setSelectedWarranty] = useState<WarrantyDetails | null>(null);

  useEffect(() => {
    fetchWarranties();
  }, [filter]);

  const fetchWarranties = async () => {
    try {
      const params = filter !== 'all' ? { status: filter } : {};
      const response = await axios.get('/api/admin/warranties', { params });
      setWarranties(response.data.warranties);
    } catch (error) {
      console.error('Failed to fetch warranties:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchWarrantyDetails = async (orderId: string) => {
    try {
      const response = await axios.get(`/api/admin/warranty/${orderId}`);
      setSelectedWarranty(response.data);
    } catch (error) {
      console.error('Failed to fetch warranty details:', error);
      alert('Failed to load warranty details');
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

  if (selectedWarranty) {
    const w = selectedWarranty.warranty;
    return (
      <>
        <Navbar />
        <div className="container">
          <h1 className="page-title">📦 Warranty Details</h1>
          <div className="card">
            <button 
              onClick={() => setSelectedWarranty(null)}
              className="btn btn-secondary"
              style={{ marginBottom: '20px' }}
            >
              ← Back to List
            </button>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
              <div>
                <h3>Order Information</h3>
                <p><strong>Order ID:</strong> {w.order_id || 'N/A'}</p>
                <p><strong>Status:</strong> <span className={`status-badge status-${w.status}`}>{w.status}</span></p>
                <p><strong>User Mobile:</strong> {w.user_mobile}</p>
              </div>
              <div>
                <h3>Payment Details</h3>
                <p><strong>Product Cost:</strong> ₹{w.product_cost?.toFixed(2) || '0.00'}</p>
                <p><strong>Payment Amount (70%):</strong> ₹{w.payment_amount?.toFixed(2) || '0.00'}</p>
              </div>
              <div>
                <h3>Warranty Duration</h3>
                <p><strong>Duration:</strong> {w.warranty_duration || 3} {w.warranty_duration === 1 ? 'Month' : 'Months'}</p>
                <p><strong>Start Date:</strong> {new Date(w.start_date).toLocaleDateString()}</p>
                <p><strong>End Date:</strong> {new Date(w.end_date).toLocaleDateString()}</p>
                {w.is_extended && (
                  <p><strong>Extended:</strong> +{w.extension_months} months</p>
                )}
              </div>
              <div>
                <h3>Product Image</h3>
                {w.product_image && (
                  <img 
                    src={w.product_image} 
                    alt="Product" 
                    style={{ maxWidth: '200px', height: 'auto', borderRadius: '8px' }}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="container">
        <h1 className="page-title">📦 Warranty Management</h1>
        <div className="filters">
          <button
            className={`btn ${filter === 'all' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setFilter('all')}
          >
            All
          </button>
          <button
            className={`btn ${filter === 'active' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setFilter('active')}
          >
            Active
          </button>
          <button
            className={`btn ${filter === 'expired' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setFilter('expired')}
          >
            Expired
          </button>
        </div>
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>User Mobile</th>
                <th>Start Date</th>
                <th>End Date</th>
                <th>Status</th>
                <th>Extended</th>
              </tr>
            </thead>
            <tbody>
              {warranties.map((warranty) => (
                <tr 
                  key={warranty.id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => warranty.order_id && fetchWarrantyDetails(warranty.order_id)}
                >
                  <td style={{ color: '#007bff', textDecoration: 'underline' }}>
                    {warranty.order_id || 'N/A'}
                  </td>
                  <td>{warranty.user_mobile}</td>
                  <td>{new Date(warranty.start_date).toLocaleDateString()}</td>
                  <td>{new Date(warranty.end_date).toLocaleDateString()}</td>
                  <td>
                    <span className={`status-badge status-${warranty.status}`}>
                      {warranty.status}
                    </span>
                  </td>
                  <td>{warranty.is_extended ? `+${warranty.extension_months} months` : 'No'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
};

export default AdminWarranties;

