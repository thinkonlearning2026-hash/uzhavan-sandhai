import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { Category } from '../lib/types';
import { categoryIcon } from '../lib/categoryIcons';

export function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    api.get<Category[]>('/catalog/categories', false).then(setCategories);
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-6 pb-24 lg:pb-10">
      <h1 className="font-display font-bold text-2xl text-gray-900 mb-5">All Categories</h1>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {categories.map((c) => {
          const Icon = categoryIcon(c.slug);
          return (
            <Link
              key={c.id}
              to={`/search?categoryId=${c.id}&name=${encodeURIComponent(c.name)}`}
              className="bg-white rounded-2xl shadow-card hover:shadow-soft transition-shadow p-5 flex flex-col items-center gap-3 text-center"
            >
              <div className="w-16 h-16 rounded-full bg-primary-light flex items-center justify-center text-primary">
                <Icon size={28} strokeWidth={1.75} />
              </div>
              <span className="font-semibold text-gray-800">{c.name}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
