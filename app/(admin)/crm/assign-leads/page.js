'use client';

import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { 
    getLeadManagersUrl, 
    toggleLeadManagerUrl, 
    assignLeadUrl, 
    getWhatsAppContactsUrl,
    deleteWhatsAppContactUrl
} from '@/app/routes/whatsappRoutes';
import { axiosDelete } from '@/libs/axiosHelper';
import { showMessage } from '@/libs/commonHelper';
import { calculateTime } from '@/libs/timeHelper';
import LoadingComponent from '@/components/common/LoadingComponent';

export default function AssignLeadsPage() {
    const user = useSelector((state) => state.adminAuth?.user);
    const token = useSelector((state) => state.adminAuth?.token);
    const router = useRouter();
    const isSuperAdmin = Number(user?.admin) === 1;

    const [loading, setLoading] = useState(true);
    const [managers, setManagers] = useState([]);
    const [stats, setStats] = useState({
        total_leads: 0,
        assigned_leads: 0,
        unassigned_leads: 0,
        total_admin_users: 0,
        active_lead_managers: 0
    });
    const [contacts, setContacts] = useState([]);
    const [contactsLoading, setContactsLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterAssignee, setFilterAssignee] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);
    const [totalLeads, setTotalLeads] = useState(0);
    const [managersPage, setManagersPage] = useState(1);
    const managersPerPage = 10;
    const [updatingUserId, setUpdatingUserId] = useState(null);
    const [reassigningContactId, setReassigningContactId] = useState(null);

    const totalPages = Math.max(1, Math.ceil(totalLeads / pageSize));
    const totalManagerPages = Math.max(1, Math.ceil(managers.length / managersPerPage));
    const paginatedManagers = managers.slice(
        (managersPage - 1) * managersPerPage,
        managersPage * managersPerPage
    );

    // Delete Lead Confirmation Modal State
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [leadToDelete, setLeadToDelete] = useState(null);
    const [deletingLead, setDeletingLead] = useState(false);

    const handleOpenDeleteModal = (contact) => {
        if (!contact) return;
        setLeadToDelete(contact);
        setDeleteModalOpen(true);
    };

    const handleConfirmDelete = async () => {
        if (!leadToDelete?.id) {
            setDeleteModalOpen(false);
            setLeadToDelete(null);
            return;
        }

        setDeletingLead(true);
        try {
            const res = await axiosDelete(`${deleteWhatsAppContactUrl}${leadToDelete.id}`, token);
            if (res?.status) {
                showMessage('success', res.msg || 'Lead deleted successfully.');
                setDeleteModalOpen(false);
                const remainingOnPage = contacts.length - 1;
                const targetPage = remainingOnPage <= 0 && currentPage > 1 ? currentPage - 1 : currentPage;
                setLeadToDelete(null);
                fetchContacts(targetPage, searchTerm, filterAssignee, pageSize);
                fetchLeadManagers();
            } else {
                showMessage('error', res?.msg || 'Failed to delete lead.');
            }
        } catch (err) {
            console.error('Error deleting lead:', err);
            showMessage('error', 'An error occurred while deleting the lead.');
        } finally {
            setDeletingLead(false);
        }
    };

    const fetchLeadManagers = async () => {
        if (!token || !isSuperAdmin) return;
        try {
            const res = await axios.get(getLeadManagersUrl, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.data?.status) {
                setManagers(res.data.managers || []);
                if (res.data.stats) {
                    setStats(res.data.stats);
                }
            }
        } catch (err) {
            console.error('Error loading lead managers:', err);
        }
    };

    const fetchContacts = async (
        page = currentPage,
        search = searchTerm,
        assignee = filterAssignee,
        limit = pageSize
    ) => {
        if (!token) return;
        setContactsLoading(true);
        try {
            const res = await axios.get(getWhatsAppContactsUrl, {
                headers: { 'Authorization': `Bearer ${token}` },
                params: {
                    search,
                    assigned_to: isSuperAdmin ? assignee : undefined,
                    page,
                    limit
                }
            });
            if (res.data?.status) {
                const rows = res.data.data || [];
                const total = Number(res.data.total ?? rows.length);
                setContacts(rows);
                setTotalLeads(total);
                setCurrentPage(res.data.page || page);
            }
        } catch (err) {
            console.error('Error loading contacts:', err);
        } finally {
            setContactsLoading(false);
        }
    };

    useEffect(() => {
        if (user && !isSuperAdmin) {
            router.replace('/crm/whatsapp');
        }
    }, [user, isSuperAdmin, router]);

    useEffect(() => {
        if (!token) return;
        if (!isSuperAdmin) {
            setLoading(false);
            return;
        }
        setLoading(true);
        Promise.all([fetchContacts(1, '', '', pageSize), fetchLeadManagers()]).finally(() => {
            setLoading(false);
        });
    }, [token, isSuperAdmin]);

    const handleToggleManager = async (manager) => {
        if (!isSuperAdmin) {
            showMessage('error', 'Only Super Admin can modify lead distribution pool.');
            return;
        }
        const nextState = manager.is_active ? 0 : 1;
        setUpdatingUserId(manager.user_id);
        try {
            const res = await axios.post(toggleLeadManagerUrl, {
                user_id: manager.user_id,
                is_active: nextState
            }, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (res.data?.status) {
                showMessage('success', `${manager.name} is now ${nextState ? 'active in' : 'removed from'} the lead distribution pool.`);
                setManagers(prev => prev.map(m => m.user_id === manager.user_id ? { ...m, is_active: nextState } : m));
                fetchLeadManagers();
            } else {
                showMessage('error', res.data?.msg || 'Failed to update status');
            }
        } catch (err) {
            showMessage('error', err.response?.data?.msg || err.message || 'Error updating manager');
        } finally {
            setUpdatingUserId(null);
        }
    };

    const handleReassignLead = async (contactId, newUserId) => {
        if (!isSuperAdmin) {
            showMessage('error', 'Only Super Admin can reassign leads.');
            return;
        }
        setReassigningContactId(contactId);
        try {
            const res = await axios.post(assignLeadUrl, {
                contact_id: contactId,
                user_id: newUserId || null
            }, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (res.data?.status) {
                const assignedManager = managers.find(m => String(m.user_id) === String(newUserId));
                showMessage('success', newUserId ? `Lead assigned to ${assignedManager?.name || 'Admin User'}.` : 'Lead unassigned.');
                fetchContacts(currentPage, searchTerm, filterAssignee, pageSize);
                if (isSuperAdmin) fetchLeadManagers();
            } else {
                showMessage('error', res.data?.msg || 'Failed to reassign lead');
            }
        } catch (err) {
            showMessage('error', err.response?.data?.msg || err.message || 'Error reassigning lead');
        } finally {
            setReassigningContactId(null);
        }
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        setCurrentPage(1);
        fetchContacts(1, searchTerm, filterAssignee, pageSize);
    };

    const handlePageChange = (nextPage) => {
        if (nextPage < 1 || nextPage > totalPages || nextPage === currentPage || contactsLoading) return;
        setCurrentPage(nextPage);
        fetchContacts(nextPage, searchTerm, filterAssignee, pageSize);
    };

    const handlePageSizeChange = (newSize) => {
        setPageSize(newSize);
        setCurrentPage(1);
        fetchContacts(1, searchTerm, filterAssignee, newSize);
    };

    const getPageNumbers = () => {
        const pages = [];
        if (totalPages <= 7) {
            for (let i = 1; i <= totalPages; i++) pages.push(i);
        } else {
            pages.push(1);
            if (currentPage > 3) pages.push('...');
            const start = Math.max(2, currentPage - 1);
            const end = Math.min(totalPages - 1, currentPage + 1);
            for (let i = start; i <= end; i++) pages.push(i);
            if (currentPage < totalPages - 2) pages.push('...');
            pages.push(totalPages);
        }
        return pages;
    };

    const showingStart = totalLeads === 0 ? 0 : (currentPage - 1) * pageSize + 1;
    const showingEnd = Math.min(currentPage * pageSize, totalLeads);

    if (user && !isSuperAdmin) {
        return (
            <div className="container-xxl flex-grow-1 container-p-y d-flex justify-content-center align-items-center" style={{ minHeight: '60vh' }}>
                <div className="card shadow-sm border-0 rounded-4 text-center p-5" style={{ maxWidth: '480px' }}>
                    <div className="avatar avatar-xl rounded-circle bg-label-danger mx-auto mb-3 d-flex align-items-center justify-content-center" style={{ width: '64px', height: '64px' }}>
                        <i className="ri ri-lock-2-line fs-2 text-danger"></i>
                    </div>
                    <h4 className="fw-bold mb-2 text-heading">Access Denied</h4>
                    <p className="text-muted mb-4 small">
                        Lead Distribution &amp; Assignment is only accessible to Administrators. Redirecting you to WhatsApp CRM...
                    </p>
                    <div>
                        <button 
                            type="button" 
                            onClick={() => router.replace('/crm/whatsapp')}
                            className="btn btn-primary rounded-pill px-4 shadow-sm d-inline-flex align-items-center gap-2"
                        >
                            <i className="ri ri-whatsapp-line"></i>
                            <span>Go to WhatsApp CRM</span>
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="container-xxl flex-grow-1 container-p-y d-flex justify-content-center align-items-center" style={{ minHeight: '60vh' }}>
                <LoadingComponent />
            </div>
        );
    }

    return (
        <div className="container-xxl flex-grow-1 container-p-y">
            {/* Header Title */}
            <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-3">
                <div>
                    <h4 className="fw-bold mb-1 text-heading">
                        <i className="ri ri-user-shared-line me-2 text-primary"></i>
                        Lead Distribution &amp; Assignment
                    </h4>
                    <p className="text-muted mb-0 small">
                        Configure auto-distribution rules for incoming WhatsApp leads and manage lead assignments across admin staff.
                    </p>
                </div>
                <div className="d-flex gap-2">
                    <button 
                        type="button" 
                        onClick={() => { fetchLeadManagers(); fetchContacts(currentPage, searchTerm, filterAssignee, pageSize); }}
                        className="btn btn-outline-primary d-flex align-items-center gap-2 rounded-pill px-3 shadow-sm"
                    >
                        <i className="ri ri-refresh-line"></i>
                        <span>Refresh Data</span>
                    </button>
                    <button 
                        type="button" 
                        onClick={() => router.push('/crm/whatsapp')}
                        className="btn btn-primary d-flex align-items-center gap-2 rounded-pill px-4 shadow-sm"
                    >
                        <i className="ri ri-whatsapp-line"></i>
                        <span>Go to WhatsApp CRM</span>
                    </button>
                </div>
            </div>

            {/* Overview Stat Cards */}
            <div className="row g-4 mb-4">
                <div className="col-sm-6 col-xl-3">
                    <div className="card shadow-sm border-0 rounded-4">
                        <div className="card-body d-flex align-items-center gap-3">
                            <div className="avatar avatar-lg rounded-circle bg-label-primary d-flex align-items-center justify-content-center" style={{ width: '54px', height: '54px' }}>
                                <i className="ri ri-user-voice-line fs-3 text-primary"></i>
                            </div>
                            <div>
                                <span className="text-muted small fw-medium">Total WhatsApp Leads</span>
                                <h3 className="mb-0 fw-bold text-heading">{stats.total_leads}</h3>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="col-sm-6 col-xl-3">
                    <div className="card shadow-sm border-0 rounded-4">
                        <div className="card-body d-flex align-items-center gap-3">
                            <div className="avatar avatar-lg rounded-circle bg-label-success d-flex align-items-center justify-content-center" style={{ width: '54px', height: '54px' }}>
                                <i className="ri ri-check-double-line fs-3 text-success"></i>
                            </div>
                            <div>
                                <span className="text-muted small fw-medium">Assigned Leads</span>
                                <h3 className="mb-0 fw-bold text-success">{stats.assigned_leads}</h3>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="col-sm-6 col-xl-3">
                    <div className="card shadow-sm border-0 rounded-4">
                        <div className="card-body d-flex align-items-center gap-3">
                            <div className="avatar avatar-lg rounded-circle bg-label-warning d-flex align-items-center justify-content-center" style={{ width: '54px', height: '54px' }}>
                                <i className="ri ri-time-line fs-3 text-warning"></i>
                            </div>
                            <div>
                                <span className="text-muted small fw-medium">Unassigned Leads</span>
                                <h3 className="mb-0 fw-bold text-warning">{stats.unassigned_leads}</h3>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="col-sm-6 col-xl-3">
                    <div className="card shadow-sm border-0 rounded-4">
                        <div className="card-body d-flex align-items-center gap-3">
                            <div className="avatar avatar-lg rounded-circle bg-label-info d-flex align-items-center justify-content-center" style={{ width: '54px', height: '54px' }}>
                                <i className="ri ri-group-line fs-3 text-info"></i>
                            </div>
                            <div>
                                <span className="text-muted small fw-medium">Active Managers in Pool</span>
                                <h3 className="mb-0 fw-bold text-info">{stats.active_lead_managers} / {stats.total_admin_users}</h3>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Section 1: Lead Distribution Pool (Auto-Assignment) */}
            <div className="card shadow-sm border-0 rounded-4 mb-4 overflow-hidden">
                <div className="card-header bg-transparent border-bottom py-3 d-flex justify-content-between align-items-center flex-wrap gap-2">
                    <div>
                        <h5 className="mb-1 fw-bold text-heading">
                            <i className="ri ri-shuffle-line me-2 text-primary"></i>
                            Auto-Distribution Pool (Round-Robin)
                        </h5>
                        <p className="text-muted small mb-0">
                            Toggle admin users who should automatically receive new incoming WhatsApp leads in equal rotation.
                        </p>
                    </div>
                    <span className="badge bg-label-primary px-3 py-2 rounded-pill small">
                        <i className="ri ri-information-line me-1"></i> Equal Round-Robin Enabled
                    </span>
                </div>

                <div className="card-body p-0">
                    <div className="table-responsive">
                        <table className="table table-hover align-middle mb-0">
                            <thead className="table-light">
                                <tr>
                                    <th className="ps-4">Admin Staff Member</th>
                                    <th>Email & Phone</th>
                                    <th>Role / Bio</th>
                                    <th className="text-center">Active Leads</th>
                                    <th className="text-center">Total Distributed</th>
                                    <th>Last Lead Assigned</th>
                                    <th className="text-center pe-4">Auto-Distribution</th>
                                </tr>
                            </thead>
                            <tbody>
                                {managers.length === 0 ? (
                                    <tr>
                                        <td colSpan="7" className="text-center py-5 text-muted">
                                            No admin users found. Create admin users in <strong>Users & Roles &gt; Admin Users</strong> to assign leads.
                                        </td>
                                    </tr>
                                ) : (
                                    paginatedManagers.map((m) => (
                                        <tr key={m.user_id}>
                                            <td className="ps-4">
                                                <div className="d-flex align-items-center gap-3">
                                                    <div className="avatar avatar-md rounded-circle bg-label-primary d-flex align-items-center justify-content-center fw-bold">
                                                        {m.name ? m.name.charAt(0).toUpperCase() : 'U'}
                                                    </div>
                                                    <div>
                                                        <p className="fw-bold text-heading mb-0">{m.name}</p>
                                                        <span className="small text-muted">ID #{m.user_id}</span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td>
                                                <p className="mb-0 small fw-medium">{m.email}</p>
                                                <span className="small text-muted">{m.phone || 'No phone'}</span>
                                            </td>
                                            <td>
                                                <span className="badge bg-label-secondary rounded-pill px-2.5 py-1">
                                                    {m.bio || 'Admin Staff'}
                                                </span>
                                            </td>
                                            <td className="text-center">
                                                <span className="badge rounded-pill bg-label-primary fs-6 px-3 py-1 fw-bold">
                                                    {m.active_leads_count}
                                                </span>
                                            </td>
                                            <td className="text-center">
                                                <span className="text-muted fw-semibold">
                                                    {m.total_assigned_count || 0}
                                                </span>
                                            </td>
                                            <td>
                                                <span className="small text-muted">
                                                    {m.last_assigned_at ? calculateTime(m.last_assigned_at) : 'Never'}
                                                </span>
                                            </td>
                                            <td className="text-center pe-4">
                                                <div className="form-check form-switch d-inline-flex align-items-center justify-content-center m-0">
                                                    <input 
                                                        className="form-check-input" 
                                                        type="checkbox" 
                                                        role="switch"
                                                        id={`switch_${m.user_id}`}
                                                        checked={Boolean(m.is_active)}
                                                        disabled={updatingUserId === m.user_id}
                                                        onChange={() => handleToggleManager(m)}
                                                        style={{ width: '42px', height: '22px', cursor: 'pointer' }}
                                                    />
                                                    <label className="form-check-label ms-2 small fw-semibold" htmlFor={`switch_${m.user_id}`}>
                                                        {m.is_active ? (
                                                            <span className="text-success">Active</span>
                                                        ) : (
                                                            <span className="text-secondary">Paused</span>
                                                        )}
                                                    </label>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
                {totalManagerPages > 1 && (
                    <div className="card-footer bg-transparent border-top py-3 px-4 d-flex align-items-center justify-content-between flex-wrap gap-2">
                        <span className="text-muted small">
                            Page <strong>{managersPage}</strong> of <strong>{totalManagerPages}</strong> ({managers.length} admin staff)
                        </span>
                        <div className="d-flex align-items-center gap-2">
                            <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary rounded-pill px-3 d-inline-flex align-items-center gap-1 fw-semibold"
                                disabled={managersPage <= 1}
                                onClick={() => setManagersPage(prev => Math.max(1, prev - 1))}
                            >
                                <i className="ri ri-arrow-left-s-line"></i>
                                <span>Previous</span>
                            </button>
                            <button
                                type="button"
                                className="btn btn-sm btn-primary rounded-pill px-3 d-inline-flex align-items-center gap-1 fw-semibold"
                                disabled={managersPage >= totalManagerPages}
                                onClick={() => setManagersPage(prev => Math.min(totalManagerPages, prev + 1))}
                            >
                                <span>Next</span>
                                <i className="ri ri-arrow-right-s-line"></i>
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Section 2: Manage & Reassign Incoming Leads */}
            <div className="card shadow-sm border-0 rounded-4">
                <div className="card-header bg-transparent border-bottom py-3 rounded-top-4">
                    <div className="row g-3 align-items-center justify-content-between">
                        <div className="col-md-5">
                            <h5 className="mb-1 fw-bold text-heading d-flex align-items-center gap-2 flex-wrap">
                                <span>
                                    <i className="ri ri-exchange-line me-2 text-primary"></i>
                                    Lead Assignments &amp; Reassignment
                                </span>
                                <span className="badge bg-label-secondary rounded-pill px-2.5 py-0.5 small">{totalLeads} leads</span>
                            </h5>
                            <p className="text-muted small mb-0">View all incoming leads and reassign them to any staff member anytime.</p>
                        </div>
                        <div className="col-md-7">
                            <form onSubmit={handleSearchSubmit} className="d-flex gap-2 justify-content-md-end flex-wrap">
                                <select 
                                    className="form-select rounded-pill" 
                                    style={{ maxWidth: '200px' }}
                                    value={filterAssignee}
                                    onChange={(e) => {
                                        const nextAssignee = e.target.value;
                                        setFilterAssignee(nextAssignee);
                                        setCurrentPage(1);
                                        fetchContacts(1, searchTerm, nextAssignee, pageSize);
                                    }}
                                >
                                    <option value="">All Leads</option>
                                    <option value="unassigned">Unassigned Leads</option>
                                    {managers.map(m => (
                                        <option key={m.user_id} value={m.user_id}>Assigned to {m.name} ({m.email})</option>
                                    ))}
                                </select>
                                <div className="input-group" style={{ maxWidth: '260px' }}>
                                    <input 
                                        type="text" 
                                        className="form-control rounded-start-pill" 
                                        placeholder="Search lead or name..." 
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                    />
                                    <button className="btn btn-primary rounded-end-pill px-3" type="submit">
                                        <i className="ri ri-search-line"></i>
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>

                <div className="card-body p-0">
                    <div className="table-responsive">
                        <table className="table table-hover align-middle mb-0">
                            <thead className="table-light">
                                <tr>
                                    <th className="ps-4">WhatsApp Lead</th>
                                    <th>Last Message</th>
                                    <th>Currently Assigned To</th>
                                    <th>Last Contacted</th>
                                    <th className="text-center pe-4">Reassign Lead</th>
                                </tr>
                            </thead>
                            <tbody>
                                {contactsLoading ? (
                                    <tr>
                                        <td colSpan="5" className="text-center py-5">
                                            <div className="spinner-border text-primary" role="status"></div>
                                            <p className="mt-2 text-muted mb-0">Loading leads...</p>
                                        </td>
                                    </tr>
                                ) : contacts.length === 0 ? (
                                    <tr>
                                        <td colSpan="5" className="text-center py-5 text-muted">
                                            No leads match the selected filter.
                                        </td>
                                    </tr>
                                ) : (
                                    contacts.map((contact) => (
                                        <tr key={contact.id}>
                                            <td className="ps-4">
                                                <div className="d-flex align-items-center gap-3">
                                                    <div className="avatar avatar-md rounded-circle bg-label-success d-flex align-items-center justify-content-center fw-bold">
                                                        <i className="ri ri-whatsapp-line text-success"></i>
                                                    </div>
                                                    <div>
                                                        <p className="fw-bold text-heading mb-0">{contact.name || 'WhatsApp Customer'}</p>
                                                        <span className="small text-muted font-monospace">{contact.wa_id}</span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td style={{ maxWidth: '280px' }}>
                                                <p className="text-truncate mb-0 small text-muted">
                                                    {contact.last_message ? (
                                                        <>
                                                            {contact.last_sender_type === 'business' && <strong className="text-primary me-1">You:</strong>}
                                                            {contact.last_message}
                                                        </>
                                                    ) : (
                                                        <em className="text-secondary">No conversation yet</em>
                                                    )}
                                                </p>
                                            </td>
                                            <td>
                                                {contact.assigned_to ? (
                                                    <div>
                                                        <span className="badge bg-label-primary px-3 py-1.5 rounded-pill d-inline-flex align-items-center gap-1.5 fw-semibold">
                                                            <i className="ri ri-user-follow-line text-primary"></i>
                                                            <span>{contact.assigned_user_name || `Admin User #${contact.assigned_to}`}</span>
                                                        </span>
                                                        {contact.assigned_user_email && (
                                                            <small className="text-muted d-block mt-1" style={{ fontSize: '11.5px' }}>
                                                                {contact.assigned_user_email}
                                                            </small>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="badge bg-label-warning px-3 py-1.5 rounded-pill d-inline-flex align-items-center gap-1.5 fw-semibold">
                                                        <i className="ri ri-question-line text-warning"></i>
                                                        <span>Unassigned</span>
                                                    </span>
                                                )}
                                            </td>
                                            <td>
                                                <span className="small text-muted">
                                                    {contact.last_message_time || contact.updated_at ? calculateTime(contact.last_message_time || contact.updated_at) : 'Just now'}
                                                </span>
                                            </td>
                                            <td className="text-center pe-4">
                                                <div className="d-inline-flex align-items-center gap-2">
                                                    <select 
                                                        className="form-select form-select-sm rounded-pill"
                                                        value={contact.assigned_to || ''}
                                                        disabled={reassigningContactId === contact.id}
                                                        onChange={(e) => handleReassignLead(contact.id, e.target.value)}
                                                        style={{ width: '220px' }}
                                                    >
                                                        <option value="">-- Unassign Lead --</option>
                                                        {managers.map(m => (
                                                            <option key={m.user_id} value={m.user_id}>
                                                                {m.name} ({m.email}) {m.is_active ? '(Active)' : '(Paused)'}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    <button 
                                                        type="button" 
                                                        onClick={() => router.push(`/crm/whatsapp`)}
                                                        className="btn btn-icon btn-sm btn-text-secondary rounded-pill text-primary"
                                                        title="Open Chat"
                                                    >
                                                        <i className="ri ri-chat-1-line fs-5"></i>
                                                    </button>
                                                    <button 
                                                        type="button" 
                                                        onClick={() => handleOpenDeleteModal(contact)}
                                                        className="btn btn-icon btn-sm btn-label-danger rounded-pill"
                                                        title="Delete Lead"
                                                    >
                                                        <i className="ri ri-delete-bin-line fs-5"></i>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Sticky Bottom Table Pagination */}
                {totalLeads > 0 && (
                    <div
                        className="card-footer border-top py-3 px-4 d-flex align-items-center justify-content-between flex-wrap gap-3 rounded-bottom-4"
                        style={{
                            position: 'sticky',
                            bottom: 0,
                            zIndex: 20,
                            backgroundColor: 'var(--bs-card-bg, #ffffff)',
                            boxShadow: '0 -4px 16px rgba(15, 23, 42, 0.08)'
                        }}
                    >
                        <div className="d-flex align-items-center gap-3 flex-wrap">
                            <span className="text-muted small fw-medium">
                                Showing <strong>{showingStart}–{showingEnd}</strong> of <strong>{totalLeads}</strong> leads
                                {' '}· Page <strong>{currentPage}</strong> of <strong>{totalPages}</strong>
                            </span>
                            <div className="d-inline-flex align-items-center gap-1.5">
                                <label htmlFor="assignLeadsPageSize" className="text-muted small mb-0">Rows:</label>
                                <select
                                    id="assignLeadsPageSize"
                                    className="form-select form-select-sm rounded-pill"
                                    style={{ width: 'auto', minWidth: '72px' }}
                                    value={pageSize}
                                    disabled={contactsLoading}
                                    onChange={(e) => handlePageSizeChange(Number(e.target.value))}
                                >
                                    <option value={10}>10</option>
                                    <option value={20}>20</option>
                                    <option value={25}>25</option>
                                    <option value={50}>50</option>
                                </select>
                            </div>
                        </div>

                        <div className="d-flex align-items-center gap-1.5 flex-wrap">
                            <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary rounded-pill px-3 d-inline-flex align-items-center gap-1 fw-semibold"
                                disabled={currentPage <= 1 || contactsLoading}
                                onClick={() => handlePageChange(currentPage - 1)}
                            >
                                <i className="ri ri-arrow-left-s-line"></i>
                                <span>Previous</span>
                            </button>

                            <div className="d-none d-sm-inline-flex align-items-center gap-1">
                                {getPageNumbers().map((pageItem, idx) =>
                                    pageItem === '...' ? (
                                        <span key={`ellipsis-${idx}`} className="px-2 text-muted small">
                                            …
                                        </span>
                                    ) : (
                                        <button
                                            key={pageItem}
                                            type="button"
                                            className={`btn btn-sm rounded-circle p-0 fw-semibold d-inline-flex align-items-center justify-content-center ${
                                                pageItem === currentPage ? 'btn-primary text-white shadow-xs' : 'btn-outline-secondary'
                                            }`}
                                            style={{ width: '32px', height: '32px' }}
                                            disabled={contactsLoading}
                                            onClick={() => handlePageChange(pageItem)}
                                        >
                                            {pageItem}
                                        </button>
                                    )
                                )}
                            </div>

                            <button
                                type="button"
                                className="btn btn-sm btn-primary rounded-pill px-3 d-inline-flex align-items-center gap-1 fw-semibold"
                                disabled={currentPage >= totalPages || contactsLoading}
                                onClick={() => handlePageChange(currentPage + 1)}
                            >
                                <span>Next</span>
                                <i className="ri ri-arrow-right-s-line"></i>
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Delete Lead Confirmation Modal */}
            {deleteModalOpen && leadToDelete && (
                <div 
                    className="modal fade show d-block" 
                    tabIndex="-1" 
                    style={{ backgroundColor: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)', zIndex: 1070 }}
                >
                    <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: '480px' }}>
                        <div className="modal-content border-0 shadow-lg rounded-4 overflow-hidden">
                            <div className="modal-header bg-danger text-white py-3 px-4 d-flex align-items-center justify-content-between">
                                <h5 className="modal-title fw-bold text-white mb-0 d-flex align-items-center gap-2">
                                    <i className="ri ri-delete-bin-fill fs-5"></i>
                                    <span>Delete CRM Lead</span>
                                </h5>
                                <button 
                                    type="button" 
                                    className="btn-close btn-close-white" 
                                    onClick={() => { setDeleteModalOpen(false); setLeadToDelete(null); }}
                                    disabled={deletingLead}
                                    aria-label="Close"
                                ></button>
                            </div>
                            <div className="modal-body p-4 text-center">
                                <div 
                                    className="rounded-circle bg-danger bg-opacity-10 text-danger d-inline-flex align-items-center justify-content-center mb-3"
                                    style={{ width: '64px', height: '64px', fontSize: '30px' }}
                                >
                                    <i className="ri ri-alert-fill"></i>
                                </div>
                                <h6 className="fw-bold text-dark mb-2">
                                    Are you sure you want to permanently delete this lead?
                                </h6>
                                <div className="card bg-light border-0 rounded-3 p-3 text-start my-3" style={{ fontSize: '13px' }}>
                                    <div className="d-flex justify-content-between mb-1">
                                        <span className="text-muted">Lead Name:</span>
                                        <strong className="text-dark">{leadToDelete.name || `Lead #${leadToDelete.id}`}</strong>
                                    </div>
                                    <div className="d-flex justify-content-between mb-1">
                                        <span className="text-muted">WhatsApp Phone:</span>
                                        <strong className="text-success font-monospace">+{leadToDelete.wa_id}</strong>
                                    </div>
                                    {leadToDelete.assigned_user_name && (
                                        <div className="d-flex justify-content-between">
                                            <span className="text-muted">Assigned Admin:</span>
                                            <span className="text-primary fw-semibold">{leadToDelete.assigned_user_name}</span>
                                        </div>
                                    )}
                                </div>
                                <div className="alert alert-warning border-0 rounded-3 text-start p-2 d-flex gap-2 align-items-start mb-0" style={{ fontSize: '12px' }}>
                                    <i className="ri ri-information-fill text-warning fs-6 mt-0.5 flex-shrink-0"></i>
                                    <span>
                                        This action will permanently delete this lead from the CRM, including conversation logs, follow-up history, and associated tasks. <strong>This action cannot be undone.</strong>
                                    </span>
                                </div>
                            </div>
                            <div className="modal-footer bg-light border-top py-2.5 px-4 d-flex justify-content-end gap-2">
                                <button
                                    type="button"
                                    className="btn btn-light rounded-pill px-4"
                                    onClick={() => { setDeleteModalOpen(false); setLeadToDelete(null); }}
                                    disabled={deletingLead}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-danger rounded-pill px-4 d-inline-flex align-items-center gap-1.5 shadow-sm fw-semibold"
                                    onClick={handleConfirmDelete}
                                    disabled={deletingLead}
                                >
                                    {deletingLead ? (
                                        <>
                                            <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                                            <span>Deleting...</span>
                                        </>
                                    ) : (
                                        <>
                                            <i className="ri ri-delete-bin-line"></i>
                                            <span>Yes, Delete Lead</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
