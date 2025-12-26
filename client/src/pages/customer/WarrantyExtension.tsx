import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import Navbar from '../../components/Navbar';
import './Customer.css';

const WarrantyExtension: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [months, setMonths] = useState<number>(1);
  const [paymentProof, setPaymentProof] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setPaymentProof(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!paymentProof) {
      setError('Please upload payment proof');
      return;
    }

    setLoading(true);
    const formData = new FormData();
    formData.append('warrantyId', id || '');
    formData.append('months', months.toString());
    formData.append('paymentProof', paymentProof);

    try {
      await axios.post('/api/extension/request', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setSuccess('Extension request submitted! Waiting for admin approval.');
      setTimeout(() => {
        navigate('/customer/dashboard');
      }, 3000);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to submit extension request');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Navbar />
      <div className="container">
        <h1 className="page-title">⏰ Extend Warranty</h1>
        <div className="card">
          <div className="extension-info">
            <div className="info-box">
              <h3>💰 Extension Fee</h3>
              <p className="price">₹99 INR</p>
              <p className="info-text">Fixed fee for any extension period</p>
            </div>
          </div>
          
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Extension Period</label>
              <select
                value={months}
                onChange={(e) => setMonths(parseInt(e.target.value))}
                required
              >
                <option value={1}>1 Month - ₹99</option>
                <option value={2}>2 Months - ₹99</option>
                <option value={3}>3 Months - ₹99</option>
              </select>
            </div>
            
            <div className="form-group">
              <label>Payment Proof *</label>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                required
              />
              <small>Upload screenshot of payment (UPI/Net Banking/Other)</small>
              {preview && (
                <img src={preview} alt="Payment proof preview" className="image-preview" />
              )}
            </div>
            
            {error && <div className="error">{error}</div>}
            {success && <div className="success">{success}</div>}
            
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Submitting Request...' : 'Submit Extension Request'}
            </button>
            
            <p className="info-note">
              ⏳ Your request will be reviewed by admin. You'll be notified once approved.
            </p>
          </form>
        </div>
      </div>
    </>
  );
};

export default WarrantyExtension;

