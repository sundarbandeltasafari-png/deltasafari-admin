'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { axiosGet, axiosPost } from '@/libs/axiosHelper';
import { showMessage } from '@/libs/commonHelper';
import LoadingComponent from '@/components/common/LoadingComponent';
import EditorTinyMCE from '@/components/blogs/EditorTinyMCE';
import {
    getSundarbanBlogCategoriesUrl,
    getSundarbanBlogDetailUrl,
    createSundarbanBlogUrl,
    updateSundarbanBlogUrl,
    getSundarbanBlogMediaUrl,
    uploadSundarbanBlogImageUrl
} from '@/app/routes/sundarbanRoutes';
import {
    getDeltaSafariBlogCategoriesUrl,
    getDeltaSafariBlogDetailUrl,
    createDeltaSafariBlogUrl,
    updateDeltaSafariBlogUrl,
    getDeltaSafariBlogMediaUrl,
    uploadDeltaSafariBlogImageUrl
} from '@/app/routes/serviceRoutes';
import { urlEncode } from '@/libs/urlHelper';

const LOCAL_SUNDARBAN_URL = 'http://localhost/sundarban-deltasafari';
const LOCAL_DELTASAFARI_URL = 'http://localhost:3000';

const slugifyClient = (str) => {
    return String(str || '')
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\s-]/g, '')
        .replace(/[\s_-]+/g, '-')
        .replace(/^-+|-+$/g, '');
};

const resolveImagePreview = (img) => {
    if (!img) return '';
    const cleaned = String(img).replace(/\\/g, '/').trim();
    if (!cleaned) return '';
    if (cleaned.startsWith('http://') || cleaned.startsWith('https://') || cleaned.startsWith('blob:')) return cleaned;
    const serverBase = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3002/').replace(/\/+$/, '');
    if (cleaned.startsWith('uploads/')) return `${serverBase}/${cleaned}`;
    if (cleaned.startsWith('posts/')) return `${serverBase}/uploads/${cleaned}`;
    if (cleaned.startsWith('images/') || cleaned.startsWith('assets/')) return `${LOCAL_SUNDARBAN_URL}/${cleaned}`;
    return `${serverBase}/uploads/posts/${cleaned.replace(/^\/+/, '')}`;
};

const resolveFallbackImagePreview = (img) => {
    if (!img) return '';
    const cleaned = String(img).replace(/\\/g, '/').trim().replace(/^\/+/, '');
    if (cleaned.startsWith('uploads/') || cleaned.startsWith('images/') || cleaned.startsWith('assets/')) {
        return `${LOCAL_SUNDARBAN_URL}/${cleaned}`;
    }
    return `${LOCAL_SUNDARBAN_URL}/uploads/posts/${cleaned}`;
};

const toDatetimeLocalValue = (dt) => {
    if (!dt) return '';
    const d = new Date(dt);
    if (isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export default function SundarbanBlogForm({ blogId = null, platform = 'sundarban' }) {
    const isDeltaSafari = platform === 'deltasafari';
    const SITE_BASE_URL = isDeltaSafari ? 'https://deltasafari.in' : 'https://sundarbandeltasafari.com';
    const BLOG_PATH_PREFIX = isDeltaSafari ? '/blogs/' : '/blog/';
    const ADMIN_LIST_PATH = isDeltaSafari ? '/blogs' : '/sundarban/blogs';
    const PLATFORM_LABEL = isDeltaSafari ? 'Delta Safari' : 'Sundarban';
    const ACCENT_BTN = isDeltaSafari ? 'btn-primary' : 'btn-success';
    const ACCENT_TEXT = isDeltaSafari ? 'text-primary' : 'text-success';

    const apiCategoriesUrl = isDeltaSafari ? getDeltaSafariBlogCategoriesUrl : getSundarbanBlogCategoriesUrl;
    const apiDetailUrl = isDeltaSafari ? getDeltaSafariBlogDetailUrl : getSundarbanBlogDetailUrl;
    const apiCreateUrl = isDeltaSafari ? createDeltaSafariBlogUrl : createSundarbanBlogUrl;
    const apiUpdateUrl = isDeltaSafari ? updateDeltaSafariBlogUrl : updateSundarbanBlogUrl;
    const apiMediaUrl = isDeltaSafari ? getDeltaSafariBlogMediaUrl : getSundarbanBlogMediaUrl;
    const apiUploadUrl = isDeltaSafari ? uploadDeltaSafariBlogImageUrl : uploadSundarbanBlogImageUrl;

    const getLiveBlogUrl = (slug, id) => {
        if (!slug) return isDeltaSafari ? `${LOCAL_DELTASAFARI_URL}/blogs` : `${LOCAL_SUNDARBAN_URL}/blog`;
        if (isDeltaSafari && id) {
            return `${LOCAL_DELTASAFARI_URL}/blogs/${encodeURI(`${slug}-${urlEncode(id)}`)}`;
        }
        return `${LOCAL_SUNDARBAN_URL}/blog/${slug}`;
    };

    const isEdit = Boolean(blogId);
    const router = useRouter();
    const token = useSelector((state) => state.adminAuth?.token);

    const [loading, setLoading] = useState(isEdit);
    const [submitting, setSubmitting] = useState(false);
    const [categories, setCategories] = useState([]);
    const [editorMode, setEditorMode] = useState('visual'); // 'visual' | 'html'
    const [slugTouched, setSlugTouched] = useState(isEdit);

    const [formData, setFormData] = useState({
        title: '',
        slug: '',
        summary: '',
        content: '',
        category_id: '',
        status: 1,
        read_time: '8 min read',
        published_at: '',
        tags: '',
        featured_image: '',
        meta_title: '',
        meta_description: '',
        meta_keywords: '',
        focus_keyword: '',
        canonical_url: '',
        og_title: '',
        og_description: '',
        og_image: '',
        schema_markup: '',
        h2_outline: ''
    });

    const [featuredFile, setFeaturedFile] = useState(null);
    const [featuredPreview, setFeaturedPreview] = useState('');
    const [removeFeatured, setRemoveFeatured] = useState(false);

    const [ogFile, setOgFile] = useState(null);
    const [ogPreview, setOgPreview] = useState('');
    const [removeOg, setRemoveOg] = useState(false);

    // Inline image upload & Media Library modal state
    const [uploadingInline, setUploadingInline] = useState(false);
    const [mediaModalOpen, setMediaModalOpen] = useState(false);
    const [mediaTarget, setMediaTarget] = useState('featured'); // 'featured' | 'og' | 'content'
    const [mediaList, setMediaList] = useState([]);
    const [mediaLoading, setMediaLoading] = useState(false);
    const [mediaSearch, setMediaSearch] = useState('');

    const featuredInputRef = useRef(null);
    const ogInputRef = useRef(null);
    const inlineImageInputRef = useRef(null);

    useEffect(() => {
        if (!token) return;
        const loadInitial = async () => {
            try {
                const catRes = await axiosGet(apiCategoriesUrl, token);
                if (catRes?.status && Array.isArray(catRes.categories)) {
                    setCategories(catRes.categories);
                    if (!isEdit && catRes.categories.length > 0) {
                        const defaultCat = isDeltaSafari
                            ? catRes.categories[0]
                            : (catRes.categories.find(c => c.slug === 'sundarban') || catRes.categories[0]);
                        setFormData(prev => ({ ...prev, category_id: prev.category_id || defaultCat.id }));
                    }
                }

                if (isEdit && blogId) {
                    setLoading(true);
                    const detailRes = await axiosGet(apiDetailUrl(blogId), token);
                    if (detailRes?.status && detailRes.blog) {
                        const b = detailRes.blog;
                        const tagStr = Array.isArray(b.tags) ? b.tags.map(t => t.name).join(', ') : '';
                        setFormData({
                            title: b.title || '',
                            slug: b.slug || '',
                            summary: b.summary || '',
                            content: b.content || '',
                            category_id: b.category_id || '',
                            status: b.status !== undefined && b.status !== null ? Number(b.status) : 1,
                            read_time: b.read_time || '8 min read',
                            published_at: toDatetimeLocalValue(b.published_at || b.created_at),
                            tags: tagStr,
                            featured_image: b.featured_image || '',
                            meta_title: b.meta_title || '',
                            meta_description: b.meta_description || '',
                            meta_keywords: b.meta_keywords || '',
                            focus_keyword: b.focus_keyword || '',
                            canonical_url: b.canonical_url || `${SITE_BASE_URL}${BLOG_PATH_PREFIX}${b.slug || ''}`,
                            og_title: b.og_title || b.meta_title || '',
                            og_description: b.og_description || b.meta_description || '',
                            og_image: b.og_image || '',
                            schema_markup: b.schema_markup || '',
                            h2_outline: b.h2_outline || ''
                        });
                        setFeaturedPreview(resolveImagePreview(b.featured_image));
                        setOgPreview(resolveImagePreview(b.og_image || b.featured_image));
                    } else {
                        showMessage(detailRes?.msg || 'Failed to load blog post', 'error');
                    }
                }
            } catch (err) {
                showMessage(err?.message || 'Error loading blog details', 'error');
            } finally {
                setLoading(false);
            }
        };
        loadInitial();
    }, [token, blogId, isEdit]);

    const handleFieldChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => {
            const next = { ...prev, [name]: value };
            if (name === 'title' && !slugTouched) {
                const autoSlug = slugifyClient(value);
                next.slug = autoSlug;
                next.canonical_url = autoSlug ? `${SITE_BASE_URL}${BLOG_PATH_PREFIX}${autoSlug}` : '';
            }
            if (name === 'slug') {
                setSlugTouched(true);
                const cleanSlug = slugifyClient(value);
                if (!prev.canonical_url || prev.canonical_url.startsWith(`${SITE_BASE_URL}${BLOG_PATH_PREFIX}`)) {
                    next.canonical_url = cleanSlug ? `${SITE_BASE_URL}${BLOG_PATH_PREFIX}${cleanSlug}` : '';
                }
            }
            return next;
        });
    };

    const handleFeaturedFileChange = (e) => {
        const file = e.target.files?.[0];
        if (file) {
            setFeaturedFile(file);
            setRemoveFeatured(false);
            setFeaturedPreview(URL.createObjectURL(file));
        }
        e.target.value = '';
    };

    const handleRemoveFeaturedImage = () => {
        setFeaturedFile(null);
        setFeaturedPreview('');
        setRemoveFeatured(true);
        setFormData(prev => ({ ...prev, featured_image: '' }));
    };

    const handleOgFileChange = (e) => {
        const file = e.target.files?.[0];
        if (file) {
            setOgFile(file);
            setRemoveOg(false);
            setOgPreview(URL.createObjectURL(file));
        }
        e.target.value = '';
    };

    const handleRemoveOgImage = () => {
        setOgFile(null);
        setOgPreview('');
        setRemoveOg(true);
        setFormData(prev => ({ ...prev, og_image: '' }));
    };

    const handleUseFeaturedAsOg = () => {
        if (!formData.featured_image && !featuredPreview) {
            showMessage('No featured image set yet.', 'warning');
            return;
        }
        setOgFile(featuredFile);
        setRemoveOg(false);
        setOgPreview(featuredPreview);
        setFormData(prev => ({ ...prev, og_image: prev.featured_image }));
        showMessage('OG Image synced with Featured Image.', 'info');
    };

    // Upload an image file to backend and return { path, full_url }
    const uploadSingleBlogImage = async (file, filename = 'blog-image.jpg') => {
        const fd = new FormData();
        fd.append('image', file, file.name || filename);
        const res = await axiosPost(apiUploadUrl, fd, token, 'multipart/form-data');
        if (res && res.status && res.path) {
            return res;
        }
        throw new Error(res?.msg || 'Image upload failed');
    };

    // TinyMCE inline upload handler
    const handleTinyMceImageUpload = async (file, filename) => {
        const res = await uploadSingleBlogImage(file, filename);
        return res.full_url || resolveImagePreview(res.path);
    };

    // Insert uploaded image directly into article body
    const handleInlineImageFile = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        setUploadingInline(true);
        try {
            const res = await uploadSingleBlogImage(file);
            const imgTag = `\n<figure class="my-4 text-center"><img src="${res.path}" alt="${formData.title || 'Sundarban Safari'}" class="img-fluid rounded-4 shadow-sm" /></figure>\n`;
            setFormData(prev => ({ ...prev, content: (prev.content || '') + imgTag }));
            showMessage('Image uploaded and inserted into article content!', 'success');
        } catch (err) {
            showMessage(err?.message || 'Failed to upload image', 'error');
        } finally {
            setUploadingInline(false);
        }
    };

    // Open Media Library modal
    const openMediaLibrary = async (target) => {
        setMediaTarget(target);
        setMediaSearch('');
        setMediaModalOpen(true);
        setMediaLoading(true);
        try {
            const res = await axiosGet(apiMediaUrl, token);
            if (res && res.status) {
                setMediaList(res.images || []);
            } else {
                showMessage(res?.msg || 'Failed to load blog media library', 'error');
            }
        } catch (err) {
            showMessage('Error loading media library', 'error');
        } finally {
            setMediaLoading(false);
        }
    };

    const handleSelectMediaItem = (item) => {
        const relPath = item.path;
        const preview = resolveImagePreview(relPath);
        if (mediaTarget === 'featured') {
            setFeaturedFile(null);
            setRemoveFeatured(false);
            setFeaturedPreview(preview);
            setFormData(prev => ({ ...prev, featured_image: relPath }));
            showMessage(`Selected "${item.name}" as Featured Image.`, 'success');
        } else if (mediaTarget === 'og') {
            setOgFile(null);
            setRemoveOg(false);
            setOgPreview(preview);
            setFormData(prev => ({ ...prev, og_image: relPath }));
            showMessage(`Selected "${item.name}" as Social Share (OG) Image.`, 'success');
        } else if (mediaTarget === 'content') {
            const imgTag = `\n<figure class="my-4 text-center"><img src="${relPath}" alt="${item.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ')}" class="img-fluid rounded-4 shadow-sm" /></figure>\n`;
            setFormData(prev => ({ ...prev, content: (prev.content || '') + imgTag }));
            showMessage(`Inserted "${item.name}" into article content.`, 'success');
        }
        setMediaModalOpen(false);
    };

    const syncOgFromMeta = () => {
        setFormData(prev => ({
            ...prev,
            og_title: prev.meta_title || prev.title,
            og_description: prev.meta_description || prev.summary
        }));
        showMessage('Copied SEO Title & Meta Description to OpenGraph tags.', 'info');
    };

    const insertH2IntoContent = (headingText) => {
        const snippet = `\n<h2 class="blog-section-heading mt-4 mb-3"><strong>${headingText}</strong></h2>\n<p class="blog-paragraph mb-3"></p>\n`;
        setFormData(prev => ({
            ...prev,
            content: (prev.content || '') + snippet
        }));
        showMessage(`Appended H2 "${headingText}" to blog content.`, 'info');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.title.trim()) {
            showMessage('Please enter the Blog H1 Heading / Title.', 'warning');
            return;
        }
        setSubmitting(true);
        try {
            const payload = new FormData();
            Object.entries(formData).forEach(([key, val]) => {
                if (val !== undefined && val !== null) {
                    payload.append(key, val);
                }
            });
            if (featuredFile) {
                payload.set('featured_image', featuredFile);
            } else if (removeFeatured) {
                payload.append('remove_featured_image', '1');
            }
            if (ogFile) {
                payload.set('og_image', ogFile);
            } else if (removeOg) {
                payload.append('remove_og_image', '1');
            }

            const url = isEdit ? apiUpdateUrl(blogId) : apiCreateUrl;
            const res = await axiosPost(url, payload, token, 'multipart/form-data');

            if (res && res.status) {
                showMessage(
                    isEdit ? `${PLATFORM_LABEL} blog updated successfully!` : `${PLATFORM_LABEL} blog created successfully!`,
                    'success'
                );
                router.push(ADMIN_LIST_PATH);
            } else {
                showMessage(res?.msg || 'Failed to save blog post', 'error');
            }
        } catch (err) {
            showMessage(err?.message || 'Error saving blog post', 'error');
        } finally {
            setSubmitting(false);
        }
    };

    const metaTitleLen = (formData.meta_title || '').length;
    const metaDescLen = (formData.meta_description || '').length;
    const h2Chips = (formData.h2_outline || '')
        .split('|')
        .map(s => s.trim())
        .filter(Boolean);

    const previewTitle = formData.meta_title || formData.title || `Your ${PLATFORM_LABEL} Blog SEO Title`;
    const previewDesc = formData.meta_description || formData.summary || 'Your meta description will appear here in Google search results.';
    const previewUrl = formData.canonical_url || `${SITE_BASE_URL}${BLOG_PATH_PREFIX}${formData.slug || 'your-blog-slug'}`;

    const filteredMedia = mediaList.filter((m) =>
        !mediaSearch.trim() || m.name.toLowerCase().includes(mediaSearch.trim().toLowerCase())
    );

    if (loading) {
        return (
            <div className="container-xxl flex-grow-1 container-p-y">
                <div className="card shadow-sm border-0 rounded-4 p-5 text-center">
                    <LoadingComponent />
                </div>
            </div>
        );
    }

    return (
        <div className="container-xxl flex-grow-1 container-p-y">
            {/* Top Bar */}
            <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
                <div>
                    <div className="d-flex align-items-center gap-2 mb-1">
                        <Link href={ADMIN_LIST_PATH} className="btn btn-sm btn-outline-secondary rounded-pill px-3">
                            <i className="ri ri-arrow-left-line me-1"></i> Back to Blogs
                        </Link>
                        {isEdit && formData.slug && (
                            <a
                                href={getLiveBlogUrl(formData.slug, blogId)}
                                target="_blank"
                                rel="noreferrer"
                                className="btn btn-sm btn-outline-primary rounded-pill px-3"
                            >
                                <i className="ri ri-external-link-line me-1"></i> View Live Blog
                            </a>
                        )}
                    </div>
                    <h4 className="fw-bold mb-0 text-dark mt-2 d-flex align-items-center gap-2">
                        <i className={`ri ri-article-line ${ACCENT_TEXT}`}></i>
                        <span>{isEdit ? `Edit ${PLATFORM_LABEL} Blog` : `Create New ${PLATFORM_LABEL} Blog`}</span>
                    </h4>
                </div>
                <div className="d-flex gap-2">
                    <Link href={ADMIN_LIST_PATH} className="btn btn-outline-secondary rounded-3 px-3">
                        Cancel
                    </Link>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={submitting}
                        className={`btn ${ACCENT_BTN} rounded-3 px-4 fw-bold d-inline-flex align-items-center gap-2 shadow-sm`}
                    >
                        {submitting ? (
                            <>
                                <span className="spinner-border spinner-border-sm"></span>
                                <span>Saving...</span>
                            </>
                        ) : (
                            <>
                                <i className="ri ri-save-3-line"></i>
                                <span>{isEdit ? 'Update Blog' : 'Publish Blog'}</span>
                            </>
                        )}
                    </button>
                </div>
            </div>

            <form onSubmit={handleSubmit}>
                <div className="row g-4">
                    {/* Left 8 Columns: Main Content + SEO Meta */}
                    <div className="col-lg-8">
                        {/* 1. Article Heading & Body */}
                        <div className="card shadow-sm border-0 rounded-4 mb-4">
                            <div className="card-header bg-white border-bottom py-3">
                                <h6 className="mb-0 fw-bold text-dark d-flex align-items-center gap-2">
                                    <i className="ri ri-file-text-line text-success"></i>
                                    <span>Article Heading &amp; Content</span>
                                </h6>
                            </div>
                            <div className="card-body p-4">
                                <div className="mb-3">
                                    <label className="form-label fw-semibold">
                                        Blog Heading (H1 Title) <span className="text-danger">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        name="title"
                                        className="form-control form-control-lg"
                                        value={formData.title}
                                        onChange={handleFieldChange}
                                        placeholder="e.g. Village Life in Sundarban and Eco Tourism"
                                        required
                                    />
                                    <small className="text-muted">Displayed as the primary <code>&lt;h1&gt;</code> heading on the blog detail page.</small>
                                </div>

                                <div className="mb-3">
                                    <label className="form-label fw-semibold">URL Slug</label>
                                    <div className="input-group">
                                        <span className="input-group-text bg-light text-muted small">{BLOG_PATH_PREFIX}</span>
                                        <input
                                            type="text"
                                            name="slug"
                                            className="form-control font-monospace"
                                            value={formData.slug}
                                            onChange={handleFieldChange}
                                            placeholder={isDeltaSafari ? 'top-places-to-visit-in-west-bengal' : 'village-life-in-sundarban-and-eco-tourism'}
                                        />
                                    </div>
                                </div>

                                <div className="mb-3">
                                    <label className="form-label fw-semibold">Short Summary / Excerpt</label>
                                    <textarea
                                        name="summary"
                                        rows="3"
                                        className="form-control"
                                        value={formData.summary}
                                        onChange={handleFieldChange}
                                        placeholder="Brief summary shown on blog cards and listings..."
                                    ></textarea>
                                </div>

                                {/* Suggested H2 Outline */}
                                <div className="mb-3 p-3 rounded-3 bg-light border">
                                    <label className="form-label fw-semibold mb-1 d-flex align-items-center gap-2">
                                        <i className="ri ri-list-ordered text-success"></i>
                                        <span>Suggested H2 Outline (pipe-separated)</span>
                                    </label>
                                    <input
                                        type="text"
                                        name="h2_outline"
                                        className="form-control form-control-sm mb-2"
                                        value={formData.h2_outline}
                                        onChange={handleFieldChange}
                                        placeholder="Section 1 | Section 2 | Section 3 | FAQs"
                                    />
                                    {h2Chips.length > 0 && (
                                        <div className="d-flex flex-wrap gap-1 align-items-center">
                                            <small className="text-muted me-1">Click to append H2:</small>
                                            {h2Chips.map((chip, idx) => (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    onClick={() => insertH2IntoContent(chip)}
                                                    className="btn btn-xs btn-outline-success rounded-pill px-2 py-0"
                                                    style={{ fontSize: '11.5px' }}
                                                    title="Append as <h2> heading in content"
                                                >
                                                    + {chip}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Content Editor with Visual / HTML Switch + Inline Image Insert */}
                                <div className="mb-0">
                                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                                        <label className="form-label fw-semibold mb-0">Article Body Content</label>
                                        <div className="d-flex flex-wrap align-items-center gap-2">
                                            <input
                                                ref={inlineImageInputRef}
                                                type="file"
                                                accept="image/*"
                                                className="d-none"
                                                onChange={handleInlineImageFile}
                                            />
                                            <button
                                                type="button"
                                                disabled={uploadingInline}
                                                onClick={() => inlineImageInputRef.current?.click()}
                                                className="btn btn-sm btn-outline-primary rounded-2"
                                                title="Upload and insert an image into the blog body"
                                            >
                                                <i className="ri ri-image-add-line me-1"></i>
                                                {uploadingInline ? 'Uploading...' : 'Upload Inline Image'}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => openMediaLibrary('content')}
                                                className="btn btn-sm btn-outline-info rounded-2"
                                                title="Insert an existing image from blog media library"
                                            >
                                                <i className="ri ri-gallery-line me-1"></i> Insert from Library
                                            </button>
                                            <div className="btn-group btn-group-sm" role="group">
                                                <button
                                                    type="button"
                                                    onClick={() => setEditorMode('visual')}
                                                    className={`btn ${editorMode === 'visual' ? 'btn-success' : 'btn-outline-secondary'}`}
                                                >
                                                    <i className="ri ri-edit-2-line me-1"></i> Visual
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setEditorMode('html')}
                                                    className={`btn ${editorMode === 'html' ? 'btn-success' : 'btn-outline-secondary'}`}
                                                >
                                                    <i className="ri ri-code-s-slash-line me-1"></i> HTML
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                    {editorMode === 'visual' ? (
                                        <div className="border rounded-3 overflow-hidden">
                                            <EditorTinyMCE
                                                value={formData.content}
                                                handleEditorChange={(html) => setFormData(prev => ({ ...prev, content: html }))}
                                                onImageUpload={handleTinyMceImageUpload}
                                            />
                                        </div>
                                    ) : (
                                        <textarea
                                            name="content"
                                            rows="18"
                                            className="form-control font-monospace"
                                            style={{ fontSize: '12.5px', lineHeight: '1.5' }}
                                            value={formData.content}
                                            onChange={handleFieldChange}
                                            placeholder="<h2 class='blog-section-heading'>...</h2><p>...</p>"
                                        ></textarea>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* 2. SEO & Meta Details Card */}
                        <div className="card shadow-sm border-0 rounded-4 mb-4">
                            <div className="card-header bg-white border-bottom py-3 d-flex justify-content-between align-items-center">
                                <h6 className="mb-0 fw-bold text-dark d-flex align-items-center gap-2">
                                    <i className="ri ri-search-eye-line text-success"></i>
                                    <span>SEO &amp; Meta Details</span>
                                </h6>
                                <button
                                    type="button"
                                    onClick={syncOgFromMeta}
                                    className="btn btn-xs btn-outline-primary rounded-pill px-3"
                                >
                                    <i className="ri ri-refresh-line me-1"></i> Sync Meta to OG Tags
                                </button>
                            </div>
                            <div className="card-body p-4">
                                {/* Google SERP Live Preview */}
                                <div className="p-3 rounded-3 border bg-white mb-4 shadow-xs">
                                    <div className="d-flex align-items-center gap-2 mb-1">
                                        <span className="badge bg-light text-muted border" style={{ fontSize: '10px' }}>GOOGLE PREVIEW</span>
                                        <small className="text-success text-truncate">{previewUrl}</small>
                                    </div>
                                    <div className="fw-semibold" style={{ color: '#1a0dab', fontSize: '17px', lineHeight: '1.3' }}>
                                        {previewTitle}
                                    </div>
                                    <div className="text-muted small mt-1" style={{ fontSize: '13px', lineHeight: '1.45' }}>
                                        {previewDesc}
                                    </div>
                                </div>

                                <div className="mb-3">
                                    <div className="d-flex justify-content-between align-items-center mb-1">
                                        <label className="form-label fw-semibold mb-0">SEO Meta Title</label>
                                        <span className={`badge ${metaTitleLen > 60 ? 'bg-warning text-dark' : metaTitleLen > 0 ? 'bg-success' : 'bg-secondary'}`}>
                                            {metaTitleLen} / 60 chars
                                        </span>
                                    </div>
                                    <input
                                        type="text"
                                        name="meta_title"
                                        className="form-control"
                                        value={formData.meta_title}
                                        onChange={handleFieldChange}
                                        placeholder="SEO title (max 60 characters recommended)"
                                    />
                                </div>

                                <div className="mb-3">
                                    <div className="d-flex justify-content-between align-items-center mb-1">
                                        <label className="form-label fw-semibold mb-0">Meta Description</label>
                                        <span className={`badge ${metaDescLen > 155 ? 'bg-warning text-dark' : metaDescLen > 0 ? 'bg-success' : 'bg-secondary'}`}>
                                            {metaDescLen} / 155 chars
                                        </span>
                                    </div>
                                    <textarea
                                        name="meta_description"
                                        rows="3"
                                        className="form-control"
                                        value={formData.meta_description}
                                        onChange={handleFieldChange}
                                        placeholder="Meta description (max 155 characters recommended)"
                                    ></textarea>
                                </div>

                                <div className="row g-3 mb-3">
                                    <div className="col-md-6">
                                        <label className="form-label fw-semibold">Focus Keyword</label>
                                        <input
                                            type="text"
                                            name="focus_keyword"
                                            className="form-control"
                                            value={formData.focus_keyword}
                                            onChange={handleFieldChange}
                                            placeholder="e.g. sundarban boat safari"
                                        />
                                    </div>
                                    <div className="col-md-6">
                                        <label className="form-label fw-semibold">Canonical URL</label>
                                        <input
                                            type="text"
                                            name="canonical_url"
                                            className="form-control"
                                            value={formData.canonical_url}
                                            onChange={handleFieldChange}
                                            placeholder="https://sundarbandeltasafari.com/blog/..."
                                        />
                                    </div>
                                </div>

                                <div className="mb-3">
                                    <label className="form-label fw-semibold">Meta Keywords</label>
                                    <input
                                        type="text"
                                        name="meta_keywords"
                                        className="form-control"
                                        value={formData.meta_keywords}
                                        onChange={handleFieldChange}
                                        placeholder="comma, separated, keywords"
                                    />
                                </div>

                                <hr className="my-4" />
                                <h6 className="fw-bold text-dark mb-3">OpenGraph (Social Share) &amp; Schema</h6>

                                <div className="mb-3">
                                    <label className="form-label fw-semibold">OG Title</label>
                                    <input
                                        type="text"
                                        name="og_title"
                                        className="form-control"
                                        value={formData.og_title}
                                        onChange={handleFieldChange}
                                        placeholder="Defaults to SEO Meta Title"
                                    />
                                </div>

                                <div className="mb-3">
                                    <label className="form-label fw-semibold">OG Description</label>
                                    <textarea
                                        name="og_description"
                                        rows="2"
                                        className="form-control"
                                        value={formData.og_description}
                                        onChange={handleFieldChange}
                                        placeholder="Defaults to Meta Description"
                                    ></textarea>
                                </div>

                                <div className="mb-0">
                                    <label className="form-label fw-semibold">JSON-LD Schema Markup (Optional)</label>
                                    <textarea
                                        name="schema_markup"
                                        rows="4"
                                        className="form-control font-monospace"
                                        style={{ fontSize: '12px' }}
                                        value={formData.schema_markup}
                                        onChange={handleFieldChange}
                                        placeholder='{"@context":"https://schema.org","@type":"Article",...}'
                                    ></textarea>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right 4 Columns: Publish Settings & Media */}
                    <div className="col-lg-4">
                        {/* Publishing Card */}
                        <div className="card shadow-sm border-0 rounded-4 mb-4">
                            <div className="card-header bg-white border-bottom py-3">
                                <h6 className="mb-0 fw-bold text-dark d-flex align-items-center gap-2">
                                    <i className="ri ri-settings-3-line text-primary"></i>
                                    <span>Publishing Settings</span>
                                </h6>
                            </div>
                            <div className="card-body p-4">
                                <div className="mb-3">
                                    <label className="form-label fw-semibold">Status</label>
                                    <select
                                        name="status"
                                        className="form-select"
                                        value={formData.status}
                                        onChange={(e) => setFormData(prev => ({ ...prev, status: Number(e.target.value) }))}
                                    >
                                        <option value={1}>Published (Live on Website)</option>
                                        <option value={0}>Draft (Hidden)</option>
                                    </select>
                                </div>

                                <div className="mb-3">
                                    <label className="form-label fw-semibold">Category</label>
                                    <select
                                        name="category_id"
                                        className="form-select"
                                        value={formData.category_id}
                                        onChange={handleFieldChange}
                                    >
                                        {categories.map((cat) => (
                                            <option key={cat.id} value={cat.id}>{cat.name}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="mb-3">
                                    <label className="form-label fw-semibold">Read Time</label>
                                    <input
                                        type="text"
                                        name="read_time"
                                        className="form-control"
                                        value={formData.read_time}
                                        onChange={handleFieldChange}
                                        placeholder="e.g. 8 min read"
                                    />
                                </div>

                                <div className="mb-3">
                                    <label className="form-label fw-semibold">Published Date</label>
                                    <input
                                        type="datetime-local"
                                        name="published_at"
                                        className="form-control"
                                        value={formData.published_at}
                                        onChange={handleFieldChange}
                                    />
                                </div>

                                <div className="mb-0">
                                    <label className="form-label fw-semibold">Tags (comma separated)</label>
                                    <input
                                        type="text"
                                        name="tags"
                                        className="form-control"
                                        value={formData.tags}
                                        onChange={handleFieldChange}
                                        placeholder="sundarban, safari, mangroves"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Featured Image Card */}
                        <div className="card shadow-sm border-0 rounded-4 mb-4">
                            <div className="card-header bg-white border-bottom py-3 d-flex justify-content-between align-items-center">
                                <h6 className="mb-0 fw-bold text-dark d-flex align-items-center gap-2">
                                    <i className="ri ri-image-line text-success"></i>
                                    <span>Featured Image</span>
                                </h6>
                                {featuredPreview && (
                                    <button
                                        type="button"
                                        onClick={handleRemoveFeaturedImage}
                                        className="btn btn-xs btn-outline-danger rounded-pill px-2"
                                        title="Remove featured image"
                                    >
                                        <i className="ri ri-delete-bin-line me-1"></i> Remove
                                    </button>
                                )}
                            </div>
                            <div className="card-body p-4">
                                <div
                                    className="rounded-3 border bg-light overflow-hidden mb-3 d-flex align-items-center justify-content-center position-relative"
                                    style={{ height: '200px', cursor: 'pointer' }}
                                    onClick={() => featuredInputRef.current?.click()}
                                >
                                    {featuredPreview ? (
                                        <img
                                            key={featuredPreview}
                                            src={featuredPreview}
                                            alt="Featured preview"
                                            className="w-100 h-100"
                                            style={{ objectFit: 'cover' }}
                                            onError={(e) => {
                                                const imgEl = e.currentTarget;
                                                if (!imgEl.dataset.fallbackTried && formData.featured_image) {
                                                    imgEl.dataset.fallbackTried = '1';
                                                    imgEl.src = resolveFallbackImagePreview(formData.featured_image);
                                                }
                                            }}
                                        />
                                    ) : (
                                        <div className="text-center text-muted p-3">
                                            <i className="ri ri-image-add-line fs-1 d-block mb-1"></i>
                                            <small>Click to upload featured image</small>
                                        </div>
                                    )}
                                </div>
                                <input
                                    ref={featuredInputRef}
                                    type="file"
                                    accept="image/*"
                                    className="d-none"
                                    onChange={handleFeaturedFileChange}
                                />
                                <div className="d-flex gap-2 mb-2">
                                    <button
                                        type="button"
                                        onClick={() => featuredInputRef.current?.click()}
                                        className="btn btn-sm btn-success flex-grow-1 rounded-3"
                                    >
                                        <i className="ri ri-upload-2-line me-1"></i> Upload
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => openMediaLibrary('featured')}
                                        className="btn btn-sm btn-outline-primary flex-grow-1 rounded-3"
                                    >
                                        <i className="ri ri-gallery-line me-1"></i> Media Library
                                    </button>
                                </div>
                                <input
                                    type="text"
                                    name="featured_image"
                                    className="form-control form-control-sm font-monospace"
                                    value={formData.featured_image}
                                    onChange={(e) => {
                                        handleFieldChange(e);
                                        setFeaturedFile(null);
                                        setRemoveFeatured(!e.target.value.trim());
                                        setFeaturedPreview(resolveImagePreview(e.target.value));
                                    }}
                                    placeholder="uploads/posts/your-image.webp"
                                />
                            </div>
                        </div>

                        {/* OG Image Card */}
                        <div className="card shadow-sm border-0 rounded-4 mb-4">
                            <div className="card-header bg-white border-bottom py-3 d-flex justify-content-between align-items-center">
                                <h6 className="mb-0 fw-bold text-dark d-flex align-items-center gap-2">
                                    <i className="ri ri-share-line text-info"></i>
                                    <span>Social Share (OG) Image</span>
                                </h6>
                                {ogPreview && (
                                    <button
                                        type="button"
                                        onClick={handleRemoveOgImage}
                                        className="btn btn-xs btn-outline-danger rounded-pill px-2"
                                        title="Remove OG image"
                                    >
                                        <i className="ri ri-delete-bin-line"></i>
                                    </button>
                                )}
                            </div>
                            <div className="card-body p-4">
                                <div
                                    className="rounded-3 border bg-light overflow-hidden mb-3 d-flex align-items-center justify-content-center"
                                    style={{ height: '140px', cursor: 'pointer' }}
                                    onClick={() => ogInputRef.current?.click()}
                                >
                                    {ogPreview ? (
                                        <img
                                            key={ogPreview}
                                            src={ogPreview}
                                            alt="OG preview"
                                            className="w-100 h-100"
                                            style={{ objectFit: 'cover' }}
                                            onError={(e) => {
                                                const imgEl = e.currentTarget;
                                                if (!imgEl.dataset.fallbackTried && (formData.og_image || formData.featured_image)) {
                                                    imgEl.dataset.fallbackTried = '1';
                                                    imgEl.src = resolveFallbackImagePreview(formData.og_image || formData.featured_image);
                                                }
                                            }}
                                        />
                                    ) : (
                                        <div className="text-center text-muted p-2">
                                            <i className="ri ri-share-box-line fs-3 d-block mb-1"></i>
                                            <small>Defaults to Featured Image</small>
                                        </div>
                                    )}
                                </div>
                                <input
                                    ref={ogInputRef}
                                    type="file"
                                    accept="image/*"
                                    className="d-none"
                                    onChange={handleOgFileChange}
                                />
                                <div className="d-flex gap-2 mb-2">
                                    <button
                                        type="button"
                                        onClick={() => ogInputRef.current?.click()}
                                        className="btn btn-sm btn-outline-info flex-grow-1 rounded-3"
                                    >
                                        <i className="ri ri-upload-2-line me-1"></i> Upload
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => openMediaLibrary('og')}
                                        className="btn btn-sm btn-outline-primary flex-grow-1 rounded-3"
                                    >
                                        <i className="ri ri-gallery-line me-1"></i> Library
                                    </button>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleUseFeaturedAsOg}
                                    className="btn btn-xs btn-outline-secondary w-100 rounded-3 mb-2"
                                >
                                    <i className="ri ri-links-line me-1"></i> Use Featured Image
                                </button>
                                <input
                                    type="text"
                                    name="og_image"
                                    className="form-control form-control-sm font-monospace"
                                    value={formData.og_image}
                                    onChange={(e) => {
                                        handleFieldChange(e);
                                        setOgFile(null);
                                        setRemoveOg(!e.target.value.trim());
                                        setOgPreview(resolveImagePreview(e.target.value));
                                    }}
                                    placeholder="Optional (defaults to featured image)"
                                />
                            </div>
                        </div>

                        {/* Sticky Save Button */}
                        <div className="d-grid gap-2">
                            <button
                                type="submit"
                                disabled={submitting}
                                className="btn btn-success btn-lg rounded-3 fw-bold shadow-sm"
                            >
                                {submitting ? (
                                    <>
                                        <span className="spinner-border spinner-border-sm me-2"></span>
                                        Saving Changes...
                                    </>
                                ) : (
                                    <>
                                        <i className="ri ri-check-double-line me-1"></i>
                                        {isEdit ? 'Save Blog Changes' : 'Create & Save Blog'}
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </form>

            {/* Blog Media Library Picker Modal */}
            {mediaModalOpen && (
                <div className="modal fade show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.6)', zIndex: 1080 }}>
                    <div className="modal-dialog modal-dialog-centered modal-xl modal-dialog-scrollable">
                        <div className="modal-content rounded-4 border-0 shadow">
                            <div className="modal-header bg-white border-bottom py-3">
                                <div>
                                    <h5 className="modal-title fw-bold text-dark mb-0 d-flex align-items-center gap-2">
                                        <i className="ri ri-gallery-line text-success"></i>
                                        <span>
                                            Blog Media Library{' '}
                                            <small className="text-muted fw-normal">
                                                ({mediaTarget === 'featured' ? 'Pick Featured Image' : mediaTarget === 'og' ? 'Pick OG Image' : 'Insert into Content'})
                                            </small>
                                        </span>
                                    </h5>
                                </div>
                                <button
                                    type="button"
                                    className="btn-close"
                                    onClick={() => setMediaModalOpen(false)}
                                ></button>
                            </div>
                            <div className="modal-body p-4">
                                <div className="mb-3 d-flex justify-content-between align-items-center flex-wrap gap-2">
                                    <input
                                        type="text"
                                        className="form-control"
                                        style={{ maxWidth: '340px' }}
                                        placeholder="Search images by filename..."
                                        value={mediaSearch}
                                        onChange={(e) => setMediaSearch(e.target.value)}
                                    />
                                    <span className="text-muted small">
                                        Showing {filteredMedia.length} of {mediaList.length} images
                                    </span>
                                </div>

                                {mediaLoading ? (
                                    <div className="py-5 text-center">
                                        <LoadingComponent />
                                    </div>
                                ) : filteredMedia.length === 0 ? (
                                    <div className="py-5 text-center text-muted">
                                        No images found matching "{mediaSearch}".
                                    </div>
                                ) : (
                                    <div className="row g-3">
                                        {filteredMedia.map((item) => (
                                            <div key={item.name} className="col-6 col-sm-4 col-md-3 col-lg-2">
                                                <div
                                                    onClick={() => handleSelectMediaItem(item)}
                                                    className="card h-100 border rounded-3 overflow-hidden shadow-xs"
                                                    style={{ cursor: 'pointer', transition: 'transform 0.15s ease' }}
                                                    title={`Click to use ${item.name}`}
                                                >
                                                    <div style={{ height: '110px', background: '#f1f5f9' }}>
                                                        <img
                                                            src={resolveImagePreview(item.path)}
                                                            alt={item.name}
                                                            className="w-100 h-100"
                                                            style={{ objectFit: 'cover' }}
                                                            loading="lazy"
                                                        />
                                                    </div>
                                                    <div className="p-2 bg-white">
                                                        <div className="text-truncate small fw-semibold text-dark" style={{ fontSize: '11px' }}>
                                                            {item.name}
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                            <div className="modal-footer bg-light border-top py-2">
                                <button
                                    type="button"
                                    className="btn btn-outline-secondary rounded-3"
                                    onClick={() => setMediaModalOpen(false)}
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
