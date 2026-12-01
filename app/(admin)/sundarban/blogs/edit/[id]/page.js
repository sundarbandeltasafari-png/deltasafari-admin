'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import SundarbanBlogForm from '@/components/sundarban/SundarbanBlogForm';

export default function EditSundarbanBlogPage() {
    const params = useParams();
    const id = params?.id;
    return <SundarbanBlogForm blogId={id} />;
}
