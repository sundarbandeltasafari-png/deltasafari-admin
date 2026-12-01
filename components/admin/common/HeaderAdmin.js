'use client'

import { toggleSidebar, closeSidebar } from "@/services/reducers/themeSlices";
import Link from "next/link"
import { usePathname } from 'next/navigation'
import { useDispatch, useSelector } from "react-redux";
import { useEffect, useState, useCallback, useRef } from "react";
import axios from "axios";
import { getTaskStatsUrl, getNoticeStatsUrl, getChatUnreadCountUrl } from "@/app/routes/whatsappRoutes";

function HeaderAdmin() {
    const pathname = usePathname();
    const sidebar = useSelector((state) => state?.theme?.sidebar);
    const user = useSelector((state) => state?.adminAuth?.user);
    const token = useSelector((state) => state?.adminAuth?.token);
    const permisions = useSelector((state) => state?.permision?.permisions || []);
    const dispatch = useDispatch();
    const [taskCount, setTaskCount] = useState(0);
    const [noticeCount, setNoticeCount] = useState(0);
    const [chatCount, setChatCount] = useState(0);
    const asideRef = useRef(null);

    // Auto-close sidebar on route change
    useEffect(() => {
        if (sidebar) {
            dispatch(closeSidebar());
        }
    }, [pathname, dispatch]);

    // Close sidebar on click outside or touch outside
    useEffect(() => {
        if (!sidebar) return;

        const handleClickOutside = (e) => {
            if (asideRef.current && !asideRef.current.contains(e.target)) {
                if (e.target.closest('.layout-menu-toggle')) return;
                dispatch(closeSidebar());
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('touchstart', handleClickOutside);

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('touchstart', handleClickOutside);
        };
    }, [sidebar, dispatch]);

    // Close sidebar when clicking any link inside the sidebar menu
    const handleSidebarClick = (e) => {
        const link = e.target.closest('a');
        if (link) {
            // Ignore if clicking the collapse/expand chevron
            if (link.classList.contains('layout-menu-toggle')) return;
            // Close sidebar in mobile view or when sidebar is open
            if (typeof window !== 'undefined' && (window.innerWidth < 1200 || sidebar)) {
                dispatch(closeSidebar());
            }
        }
    };

    const fetchTaskCount = useCallback(async () => {
        if (!token || !user?.id) return;
        try {
            const res = await axios.get(getTaskStatsUrl, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.data?.status && res.data?.stats) {
                const stats = res.data.stats;
                const unread = stats.unread_count !== undefined ? stats.unread_count : 0;
                setTaskCount(unread);
            }
        } catch (err) {}
    }, [token, user?.id]);

    const fetchNoticeCount = useCallback(async () => {
        if (!token || !user?.id) return;
        try {
            const res = await axios.get(getNoticeStatsUrl, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.data?.status && res.data?.stats) {
                setNoticeCount(res.data.stats.unread_count || 0);
            }
        } catch (err) {}
    }, [token, user?.id]);

    const fetchChatCount = useCallback(async () => {
        if (!token || !user?.id) return;
        try {
            const res = await axios.get(getChatUnreadCountUrl, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.data?.status && res.data?.unread_count !== undefined) {
                setChatCount(res.data.unread_count || 0);
            }
        } catch (err) {}
    }, [token, user?.id]);

    useEffect(() => {
        fetchTaskCount();
        fetchNoticeCount();
        fetchChatCount();

        const handleTaskChange = (e) => {
            if (e.detail?.count !== undefined) {
                setTaskCount(e.detail.count);
            } else if (e.detail?.delta !== undefined) {
                setTaskCount(prev => Math.max(0, prev + e.detail.delta));
            } else {
                fetchTaskCount();
            }
        };

        const handleNoticeChange = (e) => {
            if (e.detail?.count !== undefined) {
                setNoticeCount(e.detail.count);
            } else if (e.detail?.delta !== undefined) {
                setNoticeCount(prev => Math.max(0, prev + e.detail.delta));
            } else {
                fetchNoticeCount();
            }
        };

        const handleChatChange = (e) => {
            if (e.detail?.count !== undefined) {
                setChatCount(e.detail.count);
            } else if (e.detail?.delta !== undefined) {
                setChatCount(prev => Math.max(0, prev + e.detail.delta));
            } else {
                fetchChatCount();
            }
        };

        window.addEventListener('task_count_change', handleTaskChange);
        window.addEventListener('notice_count_change', handleNoticeChange);
        window.addEventListener('chat_count_change', handleChatChange);
        return () => {
            window.removeEventListener('task_count_change', handleTaskChange);
            window.removeEventListener('notice_count_change', handleNoticeChange);
            window.removeEventListener('chat_count_change', handleChatChange);
        };
    }, [fetchTaskCount, fetchNoticeCount, fetchChatCount]);

    function openParentmenu(e) {
        Array.from(document.getElementsByClassName('menu-item-parent')).forEach((elem) => {
            elem.classList.remove('open', 'active')
        })
        if (Array.from(e.target.closest('.menu-item-parent').classList).includes('open')) {
            e.target.closest('.menu-item-parent').classList.remove('active', 'open')
        } else {
            e.target.closest('.menu-item-parent').classList.add('active', 'open')
        }
    }

    // Helper to check if current logged in user has access to a specific route
    const hasRouteAccess = (routePath) => {
        if (!user) return false;
        // Super Admin (admin = 1) has unrestricted access to all modules
        if (user.admin === 1) return true;
        // CRM and Logout are always accessible to all admin users
        if (routePath.includes('/crm') || routePath.includes('/whatsapp') || routePath === '/logout') {
            return true;
        }
        // If user is Admin User (admin = 2) without an assigned permission group, strictly deny
        if (!user.permision_group_id && !user.role_id) {
            return false;
        }
        // If no permissions array, deny
        if (!permisions || !Array.isArray(permisions) || permisions.length === 0) {
            return false;
        }
        if (permisions.includes('*')) {
            return true;
        }
        // Check if routePath matches permitted routes
        return permisions.some(p => {
            const r = typeof p === 'string' ? p : p?.route;
            if (!r) return false;
            if (r === routePath) return true;
            if (routePath === '/' && (r === '/dashboard' || r === '/')) return true;
            if (routePath === '/dashboard' && (r === '/dashboard' || r === '/')) return true;
            if (r !== '/' && routePath.startsWith(r + '/')) return true;
            return false;
        });
    };

    // Service section items
    const hasDestination = hasRouteAccess('/zone');
    const hasCities = hasRouteAccess('/cities');
    const hasPackage = hasRouteAccess('/package');
    const hasHotels = hasRouteAccess('/hotels');
    const hasCalendar = hasRouteAccess('/calendar') || hasRouteAccess('/crm/calendar');
    const showServiceSection = hasDestination || hasCities || hasPackage || hasHotels || hasCalendar;

    // Reservations section items
    const hasBookings = hasRouteAccess('/bookings');
    const hasCorporateLead = hasRouteAccess('/corporate-lead');
    const hasCustomPackage = hasRouteAccess('/custom-package');
    const showReservationsSection = hasBookings || hasCorporateLead || hasCustomPackage;

    // Common section items
    const hasWebsiteSettings = hasRouteAccess('/websitesettings');
    const hasGeneralSettings = hasRouteAccess('/generalsettings');
    const hasFaqPages = hasRouteAccess('/faqpages');
    const hasSeoPages = hasRouteAccess('/seopages');
    const hasCommonPages = hasRouteAccess('/commonpages');
    const hasContacts = hasRouteAccess('/contacts');
    const showCommonSection = hasWebsiteSettings || hasGeneralSettings || hasFaqPages || hasSeoPages || hasCommonPages || hasContacts;

    // Blog section items (DeltaSafari Blogs)
    const hasBlogCategory = hasRouteAccess('/blogs/category') || hasRouteAccess('/news/category') || hasRouteAccess('/blogs');
    const hasBlog = hasRouteAccess('/blogs') || hasRouteAccess('/news');
    const showBlogSection = hasBlogCategory || hasBlog;

    // Users & Roles section items
    const hasUsers = hasRouteAccess('/users');
    const hasPermisions = hasRouteAccess('/permision');
    const hasAdminUsers = hasRouteAccess('/adminusers');
    const hasReferrals = hasRouteAccess('/referrals') || user?.admin === 1;
    const hasWithdrawals = hasRouteAccess('/withdrawals') || user?.admin === 1;
    const showUsersRolesSection = hasUsers || hasPermisions || hasAdminUsers || hasReferrals || hasWithdrawals;

    // Sundarban Delta Safari section items
    const hasSundarbanAll = hasRouteAccess('/sundarban');
    const hasSundarbanDashboard = hasRouteAccess('/sundarban/dashboard') || hasSundarbanAll;
    const hasSundarbanBlogs = hasRouteAccess('/sundarban/blogs') || hasSundarbanAll;
    const hasSundarbanGuide = hasRouteAccess('/sundarban/guide') || hasSundarbanAll;
    const hasSundarbanGallery = hasRouteAccess('/sundarban/gallery') || hasSundarbanAll;
    const hasSundarbanAbout = hasRouteAccess('/sundarban/about') || hasSundarbanAll;
    const hasSundarbanFaqs = hasRouteAccess('/sundarban/faqs') || hasSundarbanAll;
    const hasSundarbanContact = hasRouteAccess('/sundarban/contact') || hasSundarbanAll;
    const hasSundarbanReviews = hasRouteAccess('/sundarban/reviews') || hasSundarbanAll;
    const hasSundarbanSeo = hasRouteAccess('/sundarban/seo') || hasSundarbanAll;
    const hasSundarbanBranding = hasRouteAccess('/sundarban/branding') || hasSundarbanAll;
    const hasSundarbanPackages = hasRouteAccess('/sundarban/packages') || hasSundarbanAll;
    const hasSundarbanLeads = hasRouteAccess('/sundarban/leads') || hasSundarbanAll;
    const hasSundarbanSettings = hasRouteAccess('/sundarban/settings') || hasSundarbanAll;
    const showSundarbanSection = hasSundarbanAll || hasSundarbanDashboard || hasSundarbanBlogs || hasSundarbanGuide || hasSundarbanGallery || hasSundarbanAbout || hasSundarbanFaqs || hasSundarbanContact || hasSundarbanReviews || hasSundarbanSeo || hasSundarbanBranding || hasSundarbanPackages || hasSundarbanLeads || hasSundarbanSettings;

    // Dashboard item
    const showDashboard = hasRouteAccess('/dashboard');

    return (
        <>
            <div className={sidebar ? "layout-menu-expanded" : ''}>
                <aside id="layout-menu" ref={asideRef} className="layout-menu menu-vertical menu" onClick={handleSidebarClick}>
                    <div className="app-brand demo">
                        <Link href="/crm/calendar" className="app-brand-link">
                            <img src="/images/logo_DS.png" alt="Logo" style={{ width: "150px" }} />
                        </Link>

                        <a className="layout-menu-toggle menu-link text-large ms-auto" onClick={() => { dispatch(toggleSidebar()) }}>
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                                <path d="M8.47365 11.7183C8.11707 12.0749 8.11707 12.6531 8.47365 13.0097L12.071 16.607C12.4615 16.9975 12.4615 17.6305 12.071 18.021C11.6805 18.4115 11.0475 18.4115 10.657 18.021L5.83009 13.1941C5.37164 12.7356 5.37164 11.9924 5.83009 11.5339L10.657 6.707C11.0475 6.31653 11.6805 6.31653 12.071 6.707C12.4615 7.09747 12.4615 7.73053 12.071 8.121L8.47365 11.7183Z" fillOpacity="0.9" />
                                <path d="M14.3584 11.8336C14.0654 12.1266 14.0654 12.6014 14.3584 12.8944L18.071 16.607C18.4615 16.9975 18.4615 17.6305 18.071 18.021C17.6805 18.4115 17.0475 18.4115 16.657 18.021L11.6819 13.0459C11.3053 12.6693 11.3053 12.0587 11.6819 11.6821L16.657 6.707C17.0475 6.31653 17.6805 6.31653 18.071 6.707C18.4615 7.09747 18.4615 7.73053 18.071 8.121L14.3584 11.8336Z" fillOpacity="0.4" />
                            </svg>
                        </a>
                    </div>

                    <div className="menu-inner-shadow"></div>

                    <ul className="menu-inner py-1" style={{ height: '90vh', overflow: 'hidden', overflowY: 'auto' }}>
                        {/* Dashboards */}
                        {showDashboard && (
                            <li className={`menu-item menu-item-parent ${pathname === "/dashboard" ? 'active' : ''}`} onClick={openParentmenu}>
                                <Link href="/dashboard" className="menu-link">
                                    <i className="menu-icon icon-base ri ri-home-smile-line"></i>
                                    <div data-i18n="Dashboards">Dashboards</div>
                                </Link>
                            </li>
                        )}

                        {/* Service Section */}
                        {showServiceSection && (
                            <>
                                <li className="menu-header small mt-5">
                                    <span className="menu-header-text" data-i18n="Service">Service</span>
                                </li>
                                {hasDestination && (
                                    <li className={`menu-item menu-item-parent ${pathname.includes("/zone") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/zone" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-map-pin-5-line"></i>
                                            <div data-i18n="Destination">Destination</div>
                                        </Link>
                                    </li>
                                )}
                                {hasCities && (
                                    <li className={`menu-item menu-item-parent ${pathname.includes("/cities") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/cities" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-map-pin-2-line"></i>
                                            <div data-i18n="Cities">Cities</div>
                                        </Link>
                                    </li>
                                )}
                                {hasPackage && (
                                    <li className={`menu-item menu-item-parent ${pathname.includes("/package") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/package" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-instance-line"></i>
                                            <div data-i18n="Package">Package</div>
                                        </Link>
                                    </li>
                                )}
                                {hasHotels && (
                                    <li className={`menu-item menu-item-parent ${pathname.includes("/hotels") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/hotels" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-hotel-line"></i>
                                            <div data-i18n="Hotels">Hotels</div>
                                        </Link>
                                    </li>
                                )}
                                {hasCalendar && (
                                    <li className={`menu-item menu-item-parent ${pathname.startsWith("/crm/calendar") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/crm/calendar" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-calendar-line"></i>
                                            <div data-i18n="Calendar">Calendar</div>
                                        </Link>
                                    </li>
                                )}
                            </>
                        )}

                        {/* Reservations Section */}
                        {showReservationsSection && (
                            <>
                                <li className="menu-header small mt-5">
                                    <span className="menu-header-text" data-i18n="Reservations">Reservations</span>
                                </li>
                                {hasBookings && (
                                    <li className={`menu-item menu-item-parent ${pathname == "/bookings" || pathname == "/news/updatebookings" ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/bookings" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-reserved-line"></i>
                                            <div data-i18n="Bookings">Bookings</div>
                                        </Link>
                                    </li>
                                )}
                                {hasCorporateLead && (
                                    <li className={`menu-item menu-item-parent ${pathname.includes("/corporate-lead") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/corporate-lead" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-briefcase-line"></i>
                                            <div data-i18n="Corporate Lead">Corporate Lead</div>
                                        </Link>
                                    </li>
                                )}
                                {hasCustomPackage && (
                                    <li className={`menu-item menu-item-parent ${pathname.includes("/custom-package") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/custom-package" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-compass-3-line"></i>
                                            <div data-i18n="Custom Package">Custom Package</div>
                                        </Link>
                                    </li>
                                )}
                            </>
                        )}

                        {/* Sundarban Delta Safari Management */}
                        {showSundarbanSection && (
                            <>
                                <li className="menu-header small mt-5">
                                    <span className="menu-header-text text-success fw-bold" data-i18n="Sundarban Delta Safari">Sundarban Delta Safari</span>
                                </li>
                                {hasSundarbanDashboard && (
                                    <li className={`menu-item menu-item-parent ${pathname === "/sundarban/dashboard" ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/sundarban/dashboard" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-compass-3-fill text-success"></i>
                                            <div data-i18n="Sundarban Dashboard">Sundarban Dashboard</div>
                                        </Link>
                                    </li>
                                )}
                                {hasSundarbanBlogs && (
                                    <li className={`menu-item menu-item-parent ${pathname.startsWith("/sundarban/blogs") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/sundarban/blogs" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-article-line text-success"></i>
                                            <div data-i18n="Blogs">Blogs</div>
                                        </Link>
                                    </li>
                                )}
                                {hasSundarbanGuide && (
                                    <li className={`menu-item menu-item-parent ${pathname.startsWith("/sundarban/guide") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/sundarban/guide" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-compass-discover-line text-success"></i>
                                            <div data-i18n="Safari Guide">Safari Guide</div>
                                        </Link>
                                    </li>
                                )}
                                {hasSundarbanGallery && (
                                    <li className={`menu-item menu-item-parent ${pathname.startsWith("/sundarban/gallery") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/sundarban/gallery" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-gallery-line text-primary"></i>
                                            <div data-i18n="Gallery">Gallery</div>
                                        </Link>
                                    </li>
                                )}
                                {hasSundarbanAbout && (
                                    <li className={`menu-item menu-item-parent ${pathname.startsWith("/sundarban/about") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/sundarban/about" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-information-line text-info"></i>
                                            <div data-i18n="About Us">About Us</div>
                                        </Link>
                                    </li>
                                )}
                                {hasSundarbanFaqs && (
                                    <li className={`menu-item menu-item-parent ${pathname.startsWith("/sundarban/faqs") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/sundarban/faqs" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-question-line text-warning"></i>
                                            <div data-i18n="FAQs">FAQs</div>
                                        </Link>
                                    </li>
                                )}
                                {hasSundarbanContact && (
                                    <li className={`menu-item menu-item-parent ${pathname.startsWith("/sundarban/contact") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/sundarban/contact" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-customer-service-2-line text-danger"></i>
                                            <div data-i18n="Contact Details">Contact Details</div>
                                        </Link>
                                    </li>
                                )}
                                {hasSundarbanReviews && (
                                    <li className={`menu-item menu-item-parent ${pathname.startsWith("/sundarban/reviews") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/sundarban/reviews" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-star-smile-line text-warning"></i>
                                            <div data-i18n="User Reviews">User Reviews</div>
                                        </Link>
                                    </li>
                                )}
                                {hasSundarbanSeo && (
                                    <li className={`menu-item menu-item-parent ${pathname.startsWith("/sundarban/seo") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/sundarban/seo" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-search-eye-line text-success"></i>
                                            <div data-i18n="Manage All Page SEO">Manage All Page SEO</div>
                                        </Link>
                                    </li>
                                )}
                                {hasSundarbanBranding && (
                                    <li className={`menu-item menu-item-parent ${pathname.startsWith("/sundarban/branding") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/sundarban/branding" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-image-edit-line text-warning"></i>
                                            <div data-i18n="Logo & Favicon">Logo &amp; Favicon</div>
                                        </Link>
                                    </li>
                                )}
                                {hasSundarbanPackages && (
                                    <li className={`menu-item menu-item-parent ${pathname === "/sundarban/packages" ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/sundarban/packages" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-instance-line text-primary"></i>
                                            <div data-i18n="Sundarban Packages">Sundarban Packages</div>
                                        </Link>
                                    </li>
                                )}
                                {hasSundarbanLeads && (
                                    <li className={`menu-item menu-item-parent ${pathname === "/sundarban/leads" ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/sundarban/leads" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-user-voice-line text-info"></i>
                                            <div data-i18n="Customized Leads">Customized Leads</div>
                                        </Link>
                                    </li>
                                )}
                                {hasSundarbanSettings && (
                                    <li className={`menu-item menu-item-parent ${pathname === "/sundarban/settings" ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/sundarban/settings" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-settings-4-line text-secondary"></i>
                                            <div data-i18n="Website Settings">Website Settings</div>
                                        </Link>
                                    </li>
                                )}
                            </>
                        )}

                        {/* CRM Section (Always visible for all admins) */}
                        <li className="menu-header small mt-5">
                            <span className="menu-header-text" data-i18n="CRM">CRM</span>
                        </li>
                        <li className={`menu-item menu-item-parent ${pathname.startsWith("/crm/calendar") ? 'active' : ''}`} onClick={openParentmenu}>
                            <Link href="/crm/calendar" className="menu-link">
                                <i className="menu-icon icon-base ri ri-calendar-event-line text-danger"></i>
                                <div data-i18n="Booking Calendar">Booking Calendar</div>
                            </Link>
                        </li>
                        <li className={`menu-item menu-item-parent ${pathname.startsWith("/crm/bookings") ? 'active' : ''}`} onClick={openParentmenu}>
                            <Link href="/crm/bookings" className="menu-link">
                                <i className="menu-icon icon-base ri ri-ticket-2-line text-primary"></i>
                                <div data-i18n="CRM Bookings">CRM Bookings</div>
                            </Link>
                        </li>
                        <li className={`menu-item menu-item-parent ${pathname.startsWith("/crm/booking-users") ? 'active' : ''}`} onClick={openParentmenu}>
                            <Link href="/crm/booking-users" className="menu-link">
                                <i className="menu-icon icon-base ri ri-user-star-line text-info"></i>
                                <div data-i18n="Booking Users">Booking Users</div>
                            </Link>
                        </li>
                        <li className={`menu-item menu-item-parent ${pathname == "/crm/whatsapp" || pathname == "/crm" ? 'active' : ''}`} onClick={openParentmenu}>
                            <Link href="/crm/whatsapp" className="menu-link">
                                <i className="menu-icon icon-base ri ri-whatsapp-line text-success"></i>
                                <div data-i18n="WhatsApp Leads">WhatsApp Leads</div>
                            </Link>
                        </li>
                        <li className={`menu-item menu-item-parent ${pathname.startsWith("/crm/facebook-leads") ? 'active' : ''}`} onClick={openParentmenu}>
                            <Link href="/crm/facebook-leads" className="menu-link">
                                <i className="menu-icon icon-base ri ri-facebook-circle-fill text-primary"></i>
                                <div data-i18n="Facebook Leads">Facebook Leads</div>
                            </Link>
                        </li>
                        {Number(user?.admin) === 1 && (
                            <li className={`menu-item menu-item-parent ${pathname == "/crm/assign-leads" ? 'active' : ''}`} onClick={openParentmenu}>
                                <Link href="/crm/assign-leads" className="menu-link">
                                    <i className="menu-icon icon-base ri ri-user-shared-line text-primary"></i>
                                    <div data-i18n="Assign Leads">Assign Leads</div>
                                </Link>
                            </li>
                        )}
                        <li className={`menu-item menu-item-parent ${pathname === "/crm/followups" ? 'active' : ''}`} onClick={openParentmenu}>
                            <Link href="/crm/followups" className="menu-link">
                                <i className="menu-icon icon-base ri ri-calendar-check-line text-warning"></i>
                                <div data-i18n="Lead Follow-ups">Lead Follow-ups</div>
                            </Link>
                        </li>
                        <li className={`menu-item menu-item-parent ${pathname === "/crm/converted" ? 'active' : ''}`} onClick={openParentmenu}>
                            <Link href="/crm/converted" className="menu-link">
                                <i className="menu-icon icon-base ri ri-checkbox-circle-line text-success"></i>
                                <div data-i18n="Converted Leads">Converted Leads</div>
                            </Link>
                        </li>
                        <li className={`menu-item menu-item-parent ${pathname === "/crm/invoices" ? 'active' : ''}`} onClick={openParentmenu}>
                            <Link href="/crm/invoices" className="menu-link">
                                <i className="menu-icon icon-base ri ri-bill-line text-primary"></i>
                                <div data-i18n="Invoices & Billing">Invoices &amp; Billing</div>
                            </Link>
                        </li>
                        {Number(user?.admin) === 1 && (
                            <li className={`menu-item menu-item-parent ${pathname === "/crm/invoices/config" ? 'active' : ''}`} onClick={openParentmenu}>
                                <Link href="/crm/invoices/config" className="menu-link">
                                    <i className="menu-icon icon-base ri ri-settings-3-line text-secondary"></i>
                                    <div data-i18n="Invoice Configuration">Invoice Configuration</div>
                                </Link>
                            </li>
                        )}
                        <li className={`menu-item menu-item-parent ${pathname.startsWith("/crm/marketing") ? 'active' : ''}`} onClick={openParentmenu}>
                            <Link href="/crm/marketing" className="menu-link">
                                <i className="menu-icon icon-base ri ri-megaphone-line text-info"></i>
                                <div data-i18n="WhatsApp Marketing">WhatsApp Marketing</div>
                            </Link>
                        </li>
                        <li className={`menu-item menu-item-parent ${pathname.startsWith("/whatsapp-settings") ? 'active' : ''}`} onClick={openParentmenu}>
                            <Link href="/whatsapp-settings" className="menu-link">
                                <i className="menu-icon icon-base ri ri-whatsapp-line text-success"></i>
                                <div data-i18n="WhatsApp Settings">WhatsApp Settings</div>
                            </Link>
                        </li>
                        <li className={`menu-item menu-item-parent ${pathname.startsWith("/crm/tasks") ? 'active' : ''}`} onClick={openParentmenu}>
                            <Link href="/crm/tasks" className="menu-link">
                                <i className="menu-icon icon-base ri ri-kanban-view-2 text-warning"></i>
                                <div className="d-flex align-items-center justify-content-between w-100 pe-1">
                                    <div data-i18n="Tasks & Kanban">Tasks &amp; Kanban</div>
                                    {taskCount > 0 && (
                                        <span 
                                            className="badge rounded-pill bg-danger text-white px-2 py-0.5 ms-auto"
                                            style={{ fontSize: '11px', fontWeight: '700', letterSpacing: '0.2px' }}
                                            title={`${taskCount} active task${taskCount > 1 ? 's' : ''}`}
                                        >
                                            {taskCount}
                                        </span>
                                    )}
                                </div>
                            </Link>
                        </li>
                        <li className={`menu-item menu-item-parent ${pathname.startsWith("/crm/notices") ? 'active' : ''}`} onClick={openParentmenu}>
                            <Link href="/crm/notices" className="menu-link">
                                <i className="menu-icon icon-base ri ri-notification-badge-line text-info"></i>
                                <div className="d-flex align-items-center justify-content-between w-100 pe-1">
                                    <div data-i18n="Notice Board">Notice Board</div>
                                    {noticeCount > 0 && (
                                        <span 
                                            className="badge rounded-pill bg-info text-white px-2 py-0.5 ms-auto"
                                            style={{ fontSize: '11px', fontWeight: '700', letterSpacing: '0.2px' }}
                                            title={`${noticeCount} unread notice${noticeCount > 1 ? 's' : ''}`}
                                        >
                                            {noticeCount}
                                        </span>
                                    )}
                                </div>
                            </Link>
                        </li>
                        <li className={`menu-item menu-item-parent ${pathname.startsWith("/crm/chat") ? 'active' : ''}`} onClick={openParentmenu}>
                            <Link href="/crm/chat" className="menu-link">
                                <i className="menu-icon icon-base ri ri-chat-smile-2-line text-success"></i>
                                <div className="d-flex align-items-center justify-content-between w-100 pe-1">
                                    <div data-i18n="Team Chat">Team Chat</div>
                                    {chatCount > 0 && (
                                        <span 
                                            className="badge rounded-pill bg-success text-white px-2 py-0.5 ms-auto"
                                            style={{ fontSize: '11px', fontWeight: '700', letterSpacing: '0.2px' }}
                                            title={`${chatCount} unread message${chatCount > 1 ? 's' : ''}`}
                                        >
                                            {chatCount}
                                        </span>
                                    )}
                                </div>
                            </Link>
                        </li>

                        {/* Common Section */}
                        {showCommonSection && (
                            <>
                                <li className="menu-header small mt-5">
                                    <span className="menu-header-text" data-i18n="Common">Common</span>
                                </li>
                                {hasWebsiteSettings && (
                                    <li className={`menu-item menu-item-parent ${pathname.includes("/websitesettings") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/websitesettings" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-settings-3-line"></i>
                                            <div data-i18n="Website Settings">Website Settings</div>
                                        </Link>
                                    </li>
                                )}
                                {hasGeneralSettings && (
                                    <li className={`menu-item menu-item-parent ${pathname.includes("/generalsettings") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/generalsettings" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-home-gear-line"></i>
                                            <div data-i18n="General Settings">General Settings</div>
                                        </Link>
                                    </li>
                                )}
                                {hasFaqPages && (
                                    <li className={`menu-item menu-item-parent ${pathname.includes("/faqpages") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/faqpages" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-question-answer-line"></i>
                                            <div data-i18n="FAQ Pages">FAQ Pages</div>
                                        </Link>
                                    </li>
                                )}
                                {hasSeoPages && (
                                    <li className={`menu-item menu-item-parent ${pathname.includes("/seopages") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/seopages" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-seo-line"></i>
                                            <div data-i18n="SEO Pages">SEO Pages</div>
                                        </Link>
                                    </li>
                                )}
                                {hasCommonPages && (
                                    <li className={`menu-item menu-item-parent ${pathname.includes("/commonpages") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/commonpages" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-pages-line"></i>
                                            <div data-i18n="Common Pages">Common Pages</div>
                                        </Link>
                                    </li>
                                )}
                                {hasContacts && (
                                    <li className={`menu-item menu-item-parent ${pathname.includes("/contacts") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/contacts" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-contacts-line"></i>
                                            <div data-i18n="Contacts">Contacts</div>
                                        </Link>
                                    </li>
                                )}
                            </>
                        )}

                        {/* Blog Section (DeltaSafari Blogs) */}
                        {showBlogSection && (
                            <>
                                <li className="menu-header small mt-5">
                                    <span className="menu-header-text" data-i18n="Blog">Blog</span>
                                </li>
                                {hasBlogCategory && (
                                    <li className={`menu-item menu-item-parent ${pathname.startsWith("/blogs/category") || pathname.startsWith("/blogs/addcategory") || pathname.startsWith("/blogs/editcategory") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/blogs/category" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-menu-search-line"></i>
                                            <div data-i18n="Blog Category">Blog Category</div>
                                        </Link>
                                    </li>
                                )}
                                {hasBlog && (
                                    <li className={`menu-item menu-item-parent ${pathname === "/blogs" || pathname.startsWith("/blogs/add") && !pathname.startsWith("/blogs/addcategory") || pathname.startsWith("/blogs/edit/") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/blogs" className="menu-link">
                                            <i className="menu-icon icon-base ri ri-article-line"></i>
                                            <div data-i18n="Blogs">Blogs</div>
                                        </Link>
                                    </li>
                                )}
                            </>
                        )}

                        {/* Users & Roles Section */}
                        {showUsersRolesSection && (
                            <>
                                <li className="menu-header small mt-5">
                                    <span className="menu-header-text" data-i18n="Users & Roles">Users & Roles</span>
                                </li>
                                {hasUsers && (
                                    <li className={`menu-item menu-item-parent ${pathname == "/users" || pathname == "/users/add" || pathname == "/users/edit" || pathname == "/users/view" ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/users" className="menu-link">
                                            <i className="icon-base ri ri-user-line menu-icon"></i>
                                            <div data-i18n="Users">Users</div>
                                        </Link>
                                    </li>
                                )}
                                {hasPermisions && (
                                    <li className={`menu-item menu-item-parent ${pathname == "/permision" || pathname == "/permision/add" || pathname == "/permision/edit" || pathname == "/permision/view" ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/permision" className="menu-link">
                                            <i className="icon-base ri ri-shield-check-line menu-icon"></i>
                                            <div data-i18n="Permision Group">Permision Group</div>
                                        </Link>
                                    </li>
                                )}
                                {hasAdminUsers && (
                                    <li className={`menu-item menu-item-parent ${pathname == "/adminusers" || pathname == "/adminusers/add" || pathname == "/adminusers/edit" || pathname == "/adminusers/view" ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/adminusers" className="menu-link">
                                            <i className="icon-base ri ri-shield-user-line menu-icon"></i>
                                            <div data-i18n="Admin Users">Admin Users</div>
                                        </Link>
                                    </li>
                                )}
                                {hasReferrals && (
                                    <li className={`menu-item menu-item-parent ${pathname.includes("/referrals") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/referrals" className="menu-link">
                                            <i className="icon-base ri ri-gift-line menu-icon"></i>
                                            <div data-i18n="Referral Program">Referral Program</div>
                                        </Link>
                                    </li>
                                )}
                                {hasWithdrawals && (
                                    <li className={`menu-item menu-item-parent ${pathname.includes("/withdrawals") ? 'active' : ''}`} onClick={openParentmenu}>
                                        <Link href="/withdrawals" className="menu-link">
                                            <i className="icon-base ri ri-bank-card-line menu-icon text-primary"></i>
                                            <div data-i18n="Bank & Withdrawals">Bank &amp; Withdrawals</div>
                                        </Link>
                                    </li>
                                )}
                            </>
                        )}

                        {/* Authentication Section */}
                        <li className="menu-header small mt-5">
                            <span className="menu-header-text" data-i18n="Authentication">Authentication</span>
                        </li>
                        <li className="menu-item">
                            <Link href="/logout" className="menu-link">
                                <i className="icon-base ri ri-logout-box-line menu-icon text-danger"></i>
                                <div data-i18n="Logout">Logout</div>
                            </Link>
                        </li>
                    </ul>
                </aside>

                {sidebar && (
                    <div 
                        className="layout-overlay d-xl-none" 
                        onClick={() => dispatch(closeSidebar())}
                        style={{
                            display: 'block',
                            position: 'fixed',
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            width: '100vw',
                            height: '100vh',
                            backgroundColor: 'rgba(33, 37, 41, 0.5)',
                            zIndex: 1099,
                            cursor: 'pointer'
                        }}
                    />
                )}

                <div className="menu-mobile-toggler d-xl-none rounded-1" onClick={() => dispatch(toggleSidebar())}>
                    <a className="layout-menu-toggle menu-link text-large text-bg-secondary p-2 rounded-1" style={{ cursor: 'pointer' }}>
                        <i className="ri ri-menu-line icon-base"></i>
                        <i className="ri ri-arrow-right-s-line icon-base"></i>
                    </a>
                </div>
            </div>
        </>
    )
}

export default HeaderAdmin;