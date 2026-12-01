import { redirect } from 'next/navigation';
export default async function NewsEditCategoryRedirectPage({ params }) {
    const { slug } = await params;
    redirect(`/blogs/editcategory/${slug}`);
}
