import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import Navbar from '../../components/Navbar';
import './Admin.css';

interface ExtensionRequest {
  id: number;
  warranty_id: number;
  user_id: number;
  months: number;
  amount: number;
  payment_proof: string;
  status: string;
  admin_notes: string;
  created_at: string;
  serial_number: string;
  user_mobile: string;
}

const AdminExtensions: React.FC = () => {
  const [requests, setRequests] = useState<ExtensionRequest[]>([]);
  const [selectedRequest, setSelectedRequest] = useState<ExtensionRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState('');
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const status = searchParams.get('status') || 'all';
    fetchRequests(status === 'all' ? null : status);
  }, [searchParams]);

  const fetchRequests = async (status: string | null = null) => {
    try {
      const params = status ? { status } : {};
      const response = await axios.get('/api/extension/all', { params });
      setRequests(response.data.requests);
    } catch (error) {
      console.error('Failed to fetch extension requests:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id: number) => {
    if (!window.confirm('Are you sure you want to approve this extension request? This will extend the warranty.')) {
      return;
    }

    try {
      await axios.post(`/api/extension/${id}/approve`, { notes });
      setSelectedRequest(null);
      setNotes('');
      fetchRequests();
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to approve request');
    }
  };

  const handleReject = async (id: number) => {
    if (!window.confirm('Are you sure you want to reject this extension request?')) {
      return;
    }

    try {
      await axios.post(`/api/extension/${id}/reject`, { notes });
      setSelectedRequest(null);
      setNotes('');
      fetchRequests();
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to reject request');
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
        <h1 className="page-title">⏰ Extension Requests</h1>
        <div className="filters">
          <button
            className="btn btn-secondary"
            onClick={() => fetchRequests()}
          >
            All
          </button>
          <button
            className="btn btn-secondary"
            onClick={() => fetchRequests('pending')}
          >
            Pending
          </button>
          <button
            className="btn btn-secondary"
            onClick={() => fetchRequests('approved')}
          >
            Approved
          </button>
          <button
            className="btn btn-secondary"
            onClick={() => fetchRequests('rejected')}
          >
            Rejected
          </button>
        </div>
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Serial Number</th>
                <th>User Mobile</th>
                <th>Months</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Requested</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((request) => (
                <tr key={request.id}>
                  <td>{request.id}</td>
                  <td>{request.serial_number}</td>
                  <td>{request.user_mobile}</td>
                  <td>{request.months} month{request.months > 1 ? 's' : ''}</td>
                  <td>₹{request.amount}</td>
                  <td>
                    <span className={`status-badge status-${request.status}`}>
                      {request.status}
                    </span>
                  </td>
                  <td>{new Date(request.created_at).toLocaleDateString()}</td>
                  <td>
                    <button
                      className="btn btn-primary"
                      onClick={() => setSelectedRequest(request)}
                    >
                      View Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {selectedRequest && (
          <div className="modal-overlay" onClick={() => setSelectedRequest(null)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <h2>Extension Request #{selectedRequest.id}</h2>
              <div className="claim-details">
                <p><strong>Serial Number:</strong> {selectedRequest.serial_number}</p>
                <p><strong>User Mobile:</strong> {selectedRequest.user_mobile}</p>
                <p><strong>Extension Period:</strong> {selectedRequest.months} month{selectedRequest.months > 1 ? 's' : ''}</p>
                <p><strong>Amount:</strong> ₹{selectedRequest.amount}</p>
                <p><strong>Status:</strong> {selectedRequest.status}</p>
                <p><strong>Requested:</strong> {new Date(selectedRequest.created_at).toLocaleString()}</p>
                {selectedRequest.payment_proof && (
                  <div>
                    <h4>Payment Proof</h4>
                    <img
                      src={selectedRequest.payment_proof}
                      alt="Payment proof"
                      className="claim-image"
                    />
                  </div>
                )}
                {selectedRequest.status === 'pending' && (
                  <>
                    <div className="form-group">
                      <label>Admin Notes (Optional)</label>
                      <textarea
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        rows={3}
                      />
                    </div>
                    <div className="modal-actions">
                      <button
                        className="btn btn-success"
                        onClick={() => handleApprove(selectedRequest.id)}
                      >
                        Approve
                      </button>
                      <button
                        className="btn btn-danger"
                        onClick={() => handleReject(selectedRequest.id)}
                      >
                        Reject
                      </button>
                    </div>
                  </>
                )}
              </div>
              <button
                className="btn btn-secondary"
                onClick={() => setSelectedRequest(null)}
                style={{ marginTop: '20px' }}
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default AdminExtensions;

