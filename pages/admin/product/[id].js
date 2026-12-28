// Destination in : pages/admin/product/[id].js  (replaces the whole file)
import axios from 'axios';
import Link from 'next/link';
import { useRouter } from 'next/router';
import React, { useEffect, useReducer } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import Layout from '../../../components/Layout';
import { getError } from '../../../utils/error';



function reducer(state, action) {
  switch (action.type) {
    case 'FETCH_REQUEST':
      return { ...state, loading: true, error: '' };
    case 'FETCH_SUCCESS':
      return { ...state, loading: false, error: '' };
    case 'FETCH_FAIL':
      return { ...state, loading: false, error: action.payload };
    case 'UPDATE_REQUEST':
      return { ...state, loadingUpdate: true, errorUpdate: '' };
    case 'UPDATE_SUCCESS':
      return { ...state, loadingUpdate: false, errorUpdate: '' };
    case 'UPDATE_FAIL':
      return { ...state, loadingUpdate: false, errorUpdate: action.payload };
    case 'UPLOAD_REQUEST':
      return { 
        ...state, 
        loadingUpload: true, 
        errorUpload: '' 
      };
    case 'UPLOAD_SUCCESS':
      return {
        ...state,
        loadingUpload: false,
        errorUpload: ''
      };
    case 'UPLOAD_FAIL':
      return {
         ...state,
         loadingUpload: false, 
         errorUpload: action.payload 
      };

    default:
      return state;
  }
}
export default function AdminProductEditScreen() {


  const { query } = useRouter();
  const productId = query.id;
  const [{ loading, error, loadingUpdate, loadingUpload }, dispatch] =
    useReducer(reducer, {
      loading: true,
      error: '',
    });

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    getValues,
  } = useForm();

  useEffect(() => {
    const fetchData = async () => {
      try {
        dispatch({ type: 'FETCH_REQUEST' });
        const { data } = await axios.get(`/api/admin/products/${productId}`);
        dispatch({ type: 'FETCH_SUCCESS' });
        setValue('name', data.name);
        setValue('nameAm', data.nameAm || '');
        setValue('slug', data.slug);
        setValue('price', data.price);
        setValue('location', data.location);
        setValue('image', data.image); 
        setValue('category', data.category);
        setValue('brand', data.brand);
        setValue('countInStock', data.countInStock);
        setValue('description', data.description);
        setValue('descriptionAm', data.descriptionAm || '');
        setValue('bulky', data.bulky === true);
      } catch (err) {
        dispatch({ type: 'FETCH_FAIL', payload: getError(err) });
      }
    };

    fetchData();
  }, [productId, setValue]);

  const router = useRouter();

  // Upload a picture straight to Cloudinary (the server only signs the request) and add its
  // link to the "Image urls" box.
  const uploadHandler = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // lets you pick the same file again later
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      return toast.error('Please choose a JPG, PNG or WebP picture');
    }
    if (file.size > 5 * 1024 * 1024) return toast.error('The picture is bigger than 5 MB');

    try {
      dispatch({ type: 'UPLOAD_REQUEST' });

      // Step 1: ask our own server for permission to upload (admin only)
      let sign;
      try {
        ({ data: sign } = await axios.post('/api/admin/cloudinary-sign'));
      } catch (err) {
        throw new Error(`Upload permission failed (${err.response?.status || 'no response'}): ${getError(err)}`);
      }

      // Step 2: send the picture straight to Cloudinary
      const cloudName = sign.cloudName || process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
      const apiKey = sign.apiKey || process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY;
      const formData = new FormData();
      formData.append('file', file);
      formData.append('api_key', apiKey);
      formData.append('timestamp', sign.timestamp);
      formData.append('signature', sign.signature);
      formData.append('folder', sign.folder);
      formData.append('allowed_formats', sign.allowed_formats);

      let data;
      try {
        ({ data } = await axios.post(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, formData));
      } catch (err) {
        // Cloudinary puts its reason in data.error.message (for example "Invalid Signature ...")
        const reason = err.response?.data?.error?.message || err.message;
        throw new Error(`Cloudinary refused the upload (${err.response?.status || 'no response'}): ${reason}`);
      }

      const current = getValues('image');
      const list = (Array.isArray(current) ? current : String(current || '').split(','))
        .map((u) => String(u).trim())
        .filter(Boolean);
      setValue('image', [...list, data.secure_url].join(','), { shouldDirty: true, shouldValidate: true });

      dispatch({ type: 'UPLOAD_SUCCESS' });
      toast.success('Picture uploaded. Press Update to save the product.');
    } catch (err) {
      dispatch({ type: 'UPLOAD_FAIL', payload: getError(err) });
      toast.error(getError(err));
    }
  };

  const submitHandler = async ({
    name,
    nameAm,
    slug,
    price,
    category,
    location,
    image,
    brand,
    countInStock,
    description,
    descriptionAm,
    bulky,
  }) => {
    try {
      dispatch({ type: 'UPDATE_REQUEST' });
      await axios.put(`/api/admin/products/${productId}`, {
        name,
        nameAm,
        slug,
        price,
        category,
        location,
        image,
        brand,
        countInStock,
        description,
        descriptionAm,
        bulky: bulky === true,
      });
      dispatch({ type: 'UPDATE_SUCCESS' });
      toast.success('Product updated successfully');
      router.push('/admin/products');
    } catch (err) {
      dispatch({ type: 'UPDATE_FAIL', payload: getError(err) });
      toast.error(getError(err));
    }
  };

  return (
    <Layout title={`Edit Product ${productId}`}>
      <div className="grid md:grid-cols-4 md:gap-5">
        <div>
          <ul>
            <li>
              <Link href="/admin/dashboard">Dashboard</Link>
            </li>
            <li>
              <Link href="/admin/products" className="font-bold">
                Products
              </Link>
            </li>
            <li>
              <Link href="/admin/users">Users</Link>
            </li>
            <li>
              <Link href="/admin/orders">Orders</Link>
            </li>
          </ul>
        </div>
        <div className="md:col-span-3">
          {loading ? (
            <div>Loading...</div>
          ) : error ? (
            <div className="alert-error">{error}</div>
          ) : (
            <form
              className="mx-auto max-w-screen-md"
              onSubmit={handleSubmit(submitHandler)}
            >
              <h1 className="mb-4 text-xl">{`Edit Product ${productId}`}</h1>
              <div className="mb-4">
                <label htmlFor="name">Name</label>
                <input
                  type="text"
                  className="w-full"
                  id="name"
                  autoFocus
                  {...register('name', {
                    required: 'Please enter name',
                  })}
                />
                {errors.name && (
                  <div className="text-red-500">{errors.name.message}</div>
                )}
              </div>
              <div className="mb-4">
                <label htmlFor="nameAm">Name in Amharic (optional)</label>
                <input type="text" lang="am" className="w-full" id="nameAm" placeholder="የምርቱ ስም" {...register('nameAm')} />
                <p className="mt-1 text-sm text-stone">
                  Write the English name above and the Amharic name here. Shown when a visitor uses the Amharic site.
                </p>
              </div>
              <div className="mb-4">
                <label htmlFor="slug">Slug</label>
                <input
                  type="text"
                  className="w-full"
                  id="slug"
                  {...register('slug', {
                    required: 'Please enter slug',
                  })}
                />
                {errors.slug && (
                  <div className="text-red-500">{errors.slug.message}</div>
                )}
              </div>
              <div className="mb-4">
                <label htmlFor="price">Price</label>
                <input
                  type="text"
                  className="w-full"
                  id="price"
                  {...register('price', {
                    required: 'Please enter price',
                  })}
                />
                {errors.price && (
                  <div className="text-red-500">{errors.price.message}</div>
                )}
              </div>
              <div className="mb-4">
                <label htmlFor="image">Location</label>
                <input
                  type="text"
                  className="w-full"
                  id="location"
                  {...register('location', {
                    required: 'Please enter location',
                  })}
                />
                {errors.image && (
                  <div className="text-red-500">{errors.image.message}</div>
                )}
              </div>
             
              <div className="mb-4">
                <label htmlFor="addImg">Image urls</label>
                <input
                  type="text"
                  className="w-full"
                  id="image"
                  {...register('image', {
                    required: 'Please enter image urls separated with comma',
                  })}           
                 />
               {errors.image && (
                  <div className="text-red-500">{errors.image.message}</div>
                )}  
              </div>


              <div className="mb-4">
                <label htmlFor="imageFile">Upload picture (JPG, PNG or WebP, max 5 MB)</label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="w-full"
                  id="imageFile"
                  onChange={uploadHandler}
                />
                {loadingUpload && <div>Uploading....</div>}
              </div>


              <div className="mb-4">
                <label htmlFor="category">Category</label>
                <input
                  type="text"
                  className="w-full"
                  id="category"
                  {...register('category', {
                    required: 'Please enter category',
                  })}
                />
                {errors.category && (
                  <div className="text-red-500">{errors.category.message}</div>
                )}
              </div>
              <div className="mb-4">
                <label htmlFor="brand">Brand</label>
                <input
                  type="text"
                  className="w-full"
                  id="brand"
                  {...register('brand', {
                    required: 'Please enter brand',
                  })}
                />
                {errors.brand && (
                  <div className="text-red-500">{errors.brand.message}</div>
                )}
              </div>
              <div className="mb-4">
                <label htmlFor="countInStock">CountInStock</label>
                <input
                  type="text"
                  className="w-full"
                  id="countInStock"
                  {...register('countInStock', {
                    required: 'Please enter countInStock',
                  })}
                />
                {errors.countInStock && (
                  <div className="text-red-500">
                    {errors.countInStock.message}
                  </div>
                )}
              </div>
              <div className="mb-4">
                <label htmlFor="countInStock">Description</label>
                <input
                  type="text"
                  className="w-full"
                  id="description"
                  {...register('description', {
                    required: 'Please enter description',
                  })}
                />
                {errors.description && (
                  <div className="text-red-500">
                    {errors.description.message}
                  </div>
                )}
              </div>
              <div className="mb-4">
                <label htmlFor="descriptionAm">Description in Amharic (optional)</label>
                <textarea lang="am" rows={4} className="w-full" id="descriptionAm" placeholder="የምርቱ መግለጫ" {...register('descriptionAm')} />
              </div>
              <div className="mb-4">
                <label className="flex items-start gap-2">
                  <input type="checkbox" className="mt-1 h-4 w-4" {...register('bulky')} />
                  <span>
                    Bulky / bulk item (for example chairs, bins). It can be ordered even when out of stock, the customer
                    pays an advance, and delivery is by an external provider. Leave unticked for small items
                    (handcrafts, souvenirs), which stay cash on delivery.
                  </span>
                </label>
              </div>
              <div className="mb-4">
                <button disabled={loadingUpdate} className="primary-button">
                  {loadingUpdate ? 'Loading' : 'Update'}
                </button>
              </div>
              <div className="mb-4">
                <Link href={`/admin/products`}>Back</Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </Layout>
  );
}

AdminProductEditScreen.auth = { adminOnly: true };