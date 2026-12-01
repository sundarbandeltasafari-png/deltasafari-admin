'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useSelector } from 'react-redux';
import { axiosGet, axiosPost, axiosDelete } from '@/libs/axiosHelper';
import { showMessage } from '@/libs/commonHelper';
import { urlEncode } from '@/libs/urlHelper';
import LoadingComponent from '@/components/common/LoadingComponent';
import {
    getDeltaSafariBlogsUrl,
    toggleDeltaSafariBlogStatusUrl,
    deleteDeltaSafariBlogUrl
} from '@/app/routes/serviceRoutes';

const LOCAL_DELTASAFARI_URL = 'http://localhost:3000';
const LOCAL_SUNDARBAN_URL = 'http://localhost/sundarban-deltasafari';

const resolveThumbUrl = (img) => {
    if (!img) return '';
    const clean = String(img).replace(/\\/g, '/').trim();
    if (!clean) return '';
    if (clean.startsWith('http://') || clean.startsWith('https://')) return clean;
    const serverBase = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3002/').replace(/\/+$/, '');
    if (clean.startsWith('uploads/')) return `${serverBase}/${clean}`;
    if (clean.startsWith('posts/')) return `${serverBase}/uploads/${clean}`;
    if (clean.startsWith('images/') || clean.startsWith('assets/')) return `${LOCAL_SUNDARBAN_URL}/${clean}`;
    return `${serverBase}/uploads/posts/${clean.replace(/^\/+/, '')}`;
};

const resolveFallbackThumbUrl = (img) => {
    if (!img) return `${LOCAL_SUNDARBAN_URL}/images/banner_sundarban_boat.jpg`;
    const clean = String(img).replace(/\\/g, '/').trim().replace(/^\/+/, '');
    if (clean.startsWith('uploads/') || clean.startsWith('images/') || clean.startsWith('assets/')) {
        return `${LOCAL_SUNDARBAN_URL}/${clean}`;
    }
    return `${LOCAL_SUNDARBAN_URL}/uploads/posts/${clean}`;
};

export default function DeltaSafariBlogsPage() {
    const token = useSelector((state) => state.adminAuth?.token);
    const [loading, setLoading] = useState(true);
    const [blogs, setBlogs] = useState([]);
    const [stats, setStats] = useState({ total: 0, published: 0, drafts: 0, seo_complete: 0 });
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('all'); // 'all' | '1' | '0'
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);

    const fetchBlogs = async () => {
        if (!token) return;
        setLoading(true);
        try {
            const res = await axiosGet(getDeltaSafariBlogsUrl, token);
            if (res && res.status) {
                setBlogs(res.blogs || []);
                if (res.stats) setStats(res.stats);
            } else {
                showMessage(res?.msg || 'Failed to load Delta Safari blogs', 'error');
            }
        } catch (err) {
            showMessage(err?.message || 'Error fetching blogs', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchBlogs();
    }, [token]);

    const handleToggleStatus = async (blog) => {
        const nextStatus = Number(blog.status) === 1 ? 0 : 1;
        try {
            const res = await axiosPost(toggleDeltaSafariBlogStatusUrl(blog.id), { status: nextStatus }, token);
            if (res && res.status) {
                setBlogs(prev => prev.map(b => b.id === blog.id ? { ...b, status: nextStatus } : b));
                setStats(prev => ({
                    ...prev,
                    published: Number(prev.published || 0) + (nextStatus === 1 ? 1 : -1),
                    drafts: Number(prev.drafts || 0) + (nextStatus === 0 ? 1 : -1)
                }));
                showMessage(res.msg || 'Blog status updated!', 'success');
            } else {
                showMessage(res?.msg || 'Failed to update status', 'error');
            }
        } catch (err) {
            showMessage('Failed to update blog status', 'error');
        }
    };

    const handleDelete = async (blog) => {
        if (!window.confirm(`Are you sure you want to permanently delete "${blog.title}"?`)) return;
        try {
            const res = await axiosDelete(deleteDeltaSafariBlogUrl(blog.id), token);
            if (res && res.status) {
                showMessage('Blog deleted successfully!', 'success');
                setBlogs(prev => prev.filter(b => b.id !== blog.id));
                setStats(prev => ({
                    ...prev,
                    total: Math.max(0, Number(prev.total || 0) - 1),
                    published: Number(blog.status) === 1 ? Math.max(0, Number(prev.published || 0) - 1) : prev.published,
                    drafts: Number(blog.status) === 0 ? Math.max(0, Number(prev.drafts || 0) - 1) : prev.drafts
                }));
            } else {
                showMessage(res?.msg || 'Failed to delete blog', 'error');
            }
        } catch (err) {
            showMessage('Failed to delete blog', 'error');
        }
    };

    const filteredBlogs = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return blogs.filter((b) => {
            if (statusFilter !== 'all' && String(b.status) !== statusFilter) return false;
            if (!q) return true;
            return (
                (b.title || '').toLowerCase().includes(q) ||
                (b.slug || '').toLowerCase().includes(q) ||
                (b.meta_title || '').toLowerCase().includes(q) ||
                (b.meta_description || '').toLowerCase().includes(q) ||
                (b.focus_keyword || '').toLowerCase().includes(q)
            );
        });
    }, [blogs, searchQuery, statusFilter]);

    useEffect(() => {
        setCurrentPage(1);
    }, [searchQuery, statusFilter, pageSize]);

    const totalPages = Math.max(1, Math.ceil(filteredBlogs.length / pageSize));
    const safePage = Math.min(currentPage, totalPages);
    const startIndex = (safePage - 1) * pageSize;
    const endIndex = Math.min(startIndex + pageSize, filteredBlogs.length);

    const paginatedBlogs = useMemo(() => {
        return filteredBlogs.slice(startIndex, startIndex + pageSize);
    }, [filteredBlogs, startIndex, pageSize]);

    const pageNumbers = useMemo(() => {
        const pages = [];
        const maxPagesToShow = 5;
        let start = Math.max(1, safePage - Math.floor(maxPagesToShow / 2));
        let end = Math.min(totalPages, start + maxPagesToShow - 1);
        if (end - start + 1 < maxPagesToShow) {
            start = Math.max(1, end - maxPagesToShow + 1);
        }
        for (let p = start; p <= end; p++) {
            pages.push(p);
        }
        return pages;
    }, [safePage, totalPages]);

    return (
        <div className="container-xxl flex-grow-1 container-p-y">
            {/* Page Header */}
            <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
                <div>
                    <h4 className="fw-bold mb-1 text-dark d-flex align-items-center gap-2">
                        <i className="ri ri-article-line text-primary"></i>
                        <span>Delta Safari Blogs</span>
                    </h4>
                    <p className="text-muted small mb-0">
                        Create, edit, and manage blog articles, H1 headings, images, and SEO metadata for the main Delta Safari website (separate from Sundarban Delta Safari blogs).
                    </p>
                </div>
                <div className="d-flex gap-2 flex-wrap">
                    <Link
                        href="/blogs/category"
                        className="btn btn-outline-secondary d-inline-flex align-items-center gap-2 rounded-3 px-3"
                    >
                        <i className="ri ri-menu-search-line"></i>
                        <span>Categories</span>
                    </Link>
                    <a
                        href={`${LOCAL_DELTASAFARI_URL}/blogs`}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-outline-primary d-inline-flex align-items-center gap-2 rounded-3 px-3"
                    >
                        <i className="ri ri-external-link-line"></i>
                        <span>View Live Blog</span>
                    </a>
                    <Link
                        href="/blogs/add"
                        className="btn btn-primary d-inline-flex align-items-center gap-2 rounded-3 shadow-sm px-3 fw-semibold"
                    >
                        <i className="ri ri-add-circle-line"></i>
                        <span>Add New Blog</span>
                    </Link>
                </div>
            </div>

            {/* KPI Summary Cards */}
            <div className="row g-3 mb-4">
                <div className="col-6 col-lg-3">
                    <div className="card border-0 shadow-sm rounded-4 p-3 bg-white h-100 border-start border-4 border-primary">
                        <span className="text-muted small fw-bold text-uppercase d-block mb-1">Total Blogs</span>
                        <h3 className="fw-bold text-primary mb-0">{stats.total || blogs.length}</h3>
                    </div>
                </div>
                <div className="col-6 col-lg-3">
                    <div className="card border-0 shadow-sm rounded-4 p-3 bg-white h-100 border-start border-4 border-success">
                        <span className="text-muted small fw-bold text-uppercase d-block mb-1">Published</span>
                        <h3 className="fw-bold text-success mb-0">{stats.published || 0}</h3>
                    </div>
                </div>
                <div className="col-6 col-lg-3">
                    <div className="card border-0 shadow-sm rounded-4 p-3 bg-white h-100 border-start border-4 border-warning">
                        <span className="text-muted small fw-bold text-uppercase d-block mb-1">Drafts</span>
                        <h3 className="fw-bold text-warning mb-0">{stats.drafts || 0}</h3>
                    </div>
                </div>
                <div className="col-6 col-lg-3">
                    <div className="card border-0 shadow-sm rounded-4 p-3 bg-white h-100 border-start border-4 border-info">
                        <span className="text-muted small fw-bold text-uppercase d-block mb-1">SEO Meta Complete</span>
                        <h3 className="fw-bold text-info mb-0">{stats.seo_complete || 0}</h3>
                    </div>
                </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="card shadow-sm border-0 rounded-4 mb-4">
                <div className="card-body p-3 d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
                    <div className="d-flex flex-wrap gap-2">
                        {[
                            { key: 'all', label: `All (${blogs.length})` },
                            { key: '1', label: `Published (${blogs.filter(b => Number(b.status) === 1).length})` },
                            { key: '0', label: `Draft (${blogs.filter(b => Number(b.status) === 0).length})` }
                        ].map((tab) => (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setStatusFilter(tab.key)}
                                className={`btn btn-sm rounded-pill px-3 ${
                                    statusFilter === tab.key ? 'btn-primary fw-bold shadow-sm' : 'btn-outline-secondary'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    <div className="input-group" style={{ maxWidth: '380px' }}>
                        <span className="input-group-text bg-white border-end-0">
                            <i className="ri ri-search-line text-muted"></i>
                        </span>
                        <input
                            type="text"
                            className="form-control border-start-0"
                            placeholder="Search title, slug, SEO title, keyword..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                className="btn btn-outline-secondary"
                                onClick={() => setSearchQuery('')}
                            >
                                <i className="ri ri-close-line"></i>
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Blogs Table */}
            {loading ? (
                <div className="card shadow-sm border-0 rounded-4 p-5 text-center">
                    <LoadingComponent />
                </div>
            ) : filteredBlogs.length === 0 ? (
                <div className="card shadow-sm border-0 rounded-4 p-5 text-center">
                    <i className="ri ri-article-line text-muted display-4 mb-3"></i>
                    <h5 className="text-dark fw-bold">No Delta Safari Blogs Found</h5>
                    <p className="text-muted small mb-4">
                        {searchQuery
                            ? `No blogs matched "${searchQuery}".`
                            : 'No Delta Safari blog posts created yet. Sundarban Delta Safari blogs are managed separately under Sundarban Delta Safari → Blogs.'}
                    </p>
                    <div>
                        <Link href="/blogs/add" className="btn btn-primary rounded-3">
                            <i className="ri ri-add-line me-1"></i> Create First Delta Safari Blog
                        </Link>
                    </div>
                </div>
            ) : (
                <div className="card shadow-sm border-0 rounded-4 overflow-hidden">
                    <div className="card-header bg-white border-bottom py-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
                        <div>
                            <h6 className="mb-0 fw-bold text-dark">All Delta Safari Blog Posts</h6>
                            <small className="text-muted">
                                Showing {startIndex + 1}–{endIndex} of {filteredBlogs.length} articles (Page {safePage} of {totalPages})
                            </small>
                        </div>
                        <div className="d-flex align-items-center gap-2">
                            <span className="text-muted small">Per page:</span>
                            <select
                                className="form-select form-select-sm bg-white border rounded-3"
                                style={{ width: '75px', height: '32px', fontSize: '12px' }}
                                value={pageSize}
                                onChange={(e) => setPageSize(Number(e.target.value))}
                            >
                                {[10, 20, 50, 100].map((size) => (
                                    <option key={size} value={size}>{size}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                    <div className="table-responsive">
                        <table className="table table-hover align-middle mb-0">
                            <thead className="table-light">
                                <tr>
                                    <th style={{ width: '50px' }}>#</th>
                                    <th style={{ minWidth: '280px' }}>Blog Heading (H1) &amp; Slug</th>
                                    <th style={{ minWidth: '260px' }}>SEO Title &amp; Meta Description</th>
                                    <th style={{ width: '110px' }}>Status</th>
                                    <th style={{ width: '90px' }} className="text-center">Views</th>
                                    <th style={{ width: '150px' }} className="text-center">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {paginatedBlogs.map((blog, idx) => {
                                    const thumb = resolveThumbUrl(blog.featured_image);
                                    const titleLen = (blog.meta_title || '').length;
                                    const descLen = (blog.meta_description || '').length;
                                    const liveUrl = `${LOCAL_DELTASAFARI_URL}/blogs/${encodeURI(`${blog.slug}-${urlEncode(blog.id)}`)}`;
                                    return (
                                        <tr key={blog.id}>
                                            <td className="fw-bold text-muted">{startIndex + idx + 1}</td>
                                            <td style={{ whiteSpace: 'normal', maxWidth: '340px' }}>
                                                <div className="d-flex align-items-start gap-3">
                                                    <div
                                                        className="rounded-3 overflow-hidden bg-light border flex-shrink-0 d-flex align-items-center justify-content-center"
                                                        style={{ width: '64px', height: '48px' }}
                                                    >
                                                        {thumb ? (
                                                            <img
                                                                src={thumb}
                                                                alt={blog.title}
                                                                className="w-100 h-100"
                                                                style={{ objectFit: 'cover' }}
                                                                onError={(e) => {
                                                                    const imgEl = e.currentTarget;
                                                                    if (!imgEl.dataset.fallbackTried) {
                                                                        imgEl.dataset.fallbackTried = '1';
                                                                        imgEl.src = resolveFallbackThumbUrl(blog.featured_image);
                                                                    } else {
                                                                        imgEl.src = `${LOCAL_SUNDARBAN_URL}/images/banner_sundarban_boat.jpg`;
                                                                    }
                                                                }}
                                                            />
                                                        ) : (
                                                            <i className="ri ri-image-line text-muted"></i>
                                                        )}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <Link
                                                            href={`/blogs/edit/${blog.id}`}
                                                            className="fw-bold text-dark text-decoration-none d-block mb-1"
                                                            style={{ fontSize: '14px', lineHeight: '1.35' }}
                                                        >
                                                            {blog.title}
                                                        </Link>
                                                        <code className="text-primary bg-light px-2 py-0.5 rounded d-inline-block text-truncate" style={{ fontSize: '11px', maxWidth: '250px' }}>
                                                            /blogs/{blog.slug}
                                                        </code>
                                                    </div>
                                                </div>
                                            </td>
                                            <td style={{ whiteSpace: 'normal', maxWidth: '360px' }}>
                                                <div className="fw-semibold text-dark small mb-1" style={{ lineHeight: '1.35' }}>
                                                    {blog.meta_title || <span className="text-danger fst-italic">Missing SEO Title</span>}
                                                    <span className={`ms-1 badge ${titleLen > 60 ? 'bg-warning text-dark' : titleLen > 0 ? 'bg-success bg-opacity-10 text-success' : 'bg-danger bg-opacity-10 text-danger'}`} style={{ fontSize: '10px' }}>
                                                        {titleLen}c
                                                    </span>
                                                </div>
                                                <div className="text-muted" style={{ fontSize: '12px', lineHeight: '1.4' }}>
                                                    {blog.meta_description ? (
                                                        <>
                                                            {blog.meta_description.length > 105
                                                                ? `${blog.meta_description.slice(0, 105)}...`
                                                                : blog.meta_description}
                                                            <span className={`ms-1 badge ${descLen > 155 ? 'bg-warning text-dark' : 'bg-info bg-opacity-10 text-info'}`} style={{ fontSize: '10px' }}>
                                                                {descLen}c
                                                            </span>
                                                        </>
                                                    ) : (
                                                        <span className="text-danger fst-italic">Missing Meta Description</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td>
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleStatus(blog)}
                                                    className={`badge border-0 px-2 py-1 ${Number(blog.status) === 1 ? 'bg-success' : 'bg-secondary'}`}
                                                    style={{ cursor: 'pointer' }}
                                                    title="Click to toggle Published / Draft"
                                                >
                                                    {Number(blog.status) === 1 ? 'Published' : 'Draft'}
                                                </button>
                                            </td>
                                            <td className="text-center text-muted small fw-semibold">
                                                {Number(blog.view_count || 0).toLocaleString()}
                                            </td>
                                            <td className="text-center">
                                                <div className="d-flex justify-content-center gap-1">
                                                    <Link
                                                        href={`/blogs/edit/${blog.id}`}
                                                        className="btn btn-sm btn-outline-primary px-2 py-1 rounded-2"
                                                        title="Edit Blog & SEO"
                                                    >
                                                        <i className="ri ri-edit-box-line"></i>
                                                    </Link>
                                                    <a
                                                        href={liveUrl}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="btn btn-sm btn-outline-info px-2 py-1 rounded-2"
                                                        title="View Live on Delta Safari Website"
                                                    >
                                                        <i className="ri ri-external-link-line"></i>
                                                    </a>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(blog)}
                                                        className="btn btn-sm btn-outline-danger px-2 py-1 rounded-2"
                                                        title="Delete Blog"
                                                    >
                                                        <i className="ri ri-delete-bin-line"></i>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination Footer */}
                    <div className="card-footer bg-white border-top py-3 px-4 d-flex align-items-center justify-content-between flex-wrap gap-3">
                        <div className="d-flex align-items-center gap-3 flex-wrap">
                            <span className="text-muted small">
                                Showing <strong className="text-dark">{startIndex + 1}</strong> to{' '}
                                <strong className="text-dark">{endIndex}</strong> of{' '}
                                <strong className="text-dark">{filteredBlogs.length}</strong> blogs
                            </span>

                            <div className="d-flex align-items-center gap-2">
                                <span className="text-muted small">Show:</span>
                                <select
                                    className="form-select form-select-sm bg-white border rounded-3"
                                    style={{ width: '75px', height: '32px', fontSize: '12px' }}
                                    value={pageSize}
                                    onChange={(e) => setPageSize(Number(e.target.value))}
                                >
                                    {[10, 20, 50, 100].map((size) => (
                                        <option key={size} value={size}>{size}</option>
                                    ))}
                                </select>
                                <span className="text-muted small">per page</span>
                            </div>
                        </div>

                        <div className="d-flex align-items-center gap-1">
                            <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary rounded-pill px-2 d-inline-flex align-items-center justify-content-center"
                                style={{ width: '32px', height: '32px' }}
                                onClick={() => setCurrentPage(1)}
                                disabled={safePage <= 1}
                                title="First Page"
                            >
                                <i className="ri ri-skip-back-line"></i>
                            </button>

                            <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary rounded-pill px-3 d-inline-flex align-items-center gap-1"
                                style={{ height: '32px' }}
                                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                disabled={safePage <= 1}
                            >
                                <i className="ri ri-arrow-left-s-line"></i> Prev
                            </button>

                            <div className="d-flex align-items-center gap-1 mx-1">
                                {pageNumbers.map((pageNum) => (
                                    <button
                                        key={pageNum}
                                        type="button"
                                        className={`btn btn-sm rounded-circle p-0 d-inline-flex align-items-center justify-content-center ${
                                            safePage === pageNum
                                                ? 'btn-primary text-white shadow-xs'
                                                : 'btn-light text-dark border'
                                        }`}
                                        style={{
                                            width: '32px',
                                            height: '32px',
                                            fontSize: '13px',
                                            fontWeight: safePage === pageNum ? '700' : '500'
                                        }}
                                        onClick={() => setCurrentPage(pageNum)}
                                    >
                                        {pageNum}
                                    </button>
                                ))}
                            </div>

                            <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary rounded-pill px-3 d-inline-flex align-items-center gap-1"
                                style={{ height: '32px' }}
                                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                disabled={safePage >= totalPages}
                            >
                                Next <i className="ri ri-arrow-right-s-line"></i>
                            </button>

                            <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary rounded-pill px-2 d-inline-flex align-items-center justify-content-center"
                                style={{ width: '32px', height: '32px' }}
                                onClick={() => setCurrentPage(totalPages)}
                                disabled={safePage >= totalPages}
                                title="Last Page"
                            >
                                <i className="ri ri-skip-forward-line"></i>
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
