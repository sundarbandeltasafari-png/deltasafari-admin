"use client"
import { getAllCategoryUrl } from '@/app/routes/serviceRoutes';
import CategoryCard from '@/components/blogs/CategoryCard';
import NotFound from '@/components/common/NotFound';
import axios from 'axios';
import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react'
import { useSelector } from 'react-redux';

function BlogCategoryPage() {
    const [loading, setLoading] = useState(true);
    const [categories, setCategories] = useState([]);
    const [sortedRoots, setsortedRoots] = useState([]);
    const route = useRouter();
    const token = useSelector((state) => state.adminAuth?.token);
    const user = useSelector((state) => state.adminAuth?.user);
    const permisions = useSelector((state) => state.permision?.permisions || []);

    const canAddCategory = user?.admin === 1 || permisions.includes('/blogs/addcategory') || permisions.includes('/news/addcategory') || permisions.includes('*');

    async function getCategories() {
        try {
            const response = await axios.get(getAllCategoryUrl, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            return { status: false, msg: error.response ? error.response.data : error.message };
        }
    }

    useEffect(() => {
        if (!token) return;
        getCategories().then((res) => {
            if (res?.status) {
                setCategories(res.category || []);
                setsortedRoots([...(res.category || [])].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)));
            }
            setLoading(false);
        });
    }, [token]);

    return (
        <section className='p-3'>
            <div className='card mt-10'>
                <div className='card-header d-flex justify-content-between p-3 pb-4'>
                    <div>
                        <h4>Blog Category</h4>
                        <p className='mb-0'>Manage your blog categories</p>
                    </div>
                    <div>
                        {canAddCategory && (
                            <button onClick={() => { route.push("/blogs/addcategory") }} className='btn btn-primary'>
                                <i className="bi bi-plus-lg me-2"></i>
                                Add Category
                            </button>
                        )}
                    </div>
                </div>
            </div>
            {!loading && (
                <div className="category-explorer p-3">
                    {sortedRoots.length > 0 ? (
                        sortedRoots.map(cat => (
                            <CategoryCard key={cat.id} category={cat} level={0} />
                        ))
                    ) : (
                        <NotFound />
                    )}
                </div>
            )}
        </section>
    );
}

export default BlogCategoryPage;
