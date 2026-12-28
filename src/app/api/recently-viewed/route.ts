import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { ApiError } from '@/lib/api-error-handler';
import { db } from '@/lib/db';
import { getAllProducts } from '@/lib/commerce-server';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const idsParam = searchParams.get('ids');

    if (idsParam !== null) {
      const requestedIds = Array.from(
        new Set(
          idsParam
            .split(',')
            .map((id) => id.trim())
            .filter(Boolean),
        ),
      ).slice(0, 24);

      if (requestedIds.length === 0) {
        return NextResponse.json({ success: true, products: [] });
      }

      const allProducts = await getAllProducts();
      const productMap = new Map(allProducts.map((product) => [product.id, product]));
      const products = requestedIds
        .map((id) => productMap.get(id))
        .filter(Boolean);

      return NextResponse.json({
        success: true,
        products,
      });
    }

    const session = await requireUser();
    const limit = Math.min(parseInt(searchParams.get('limit') || '8', 10), 24);

    const recentViews = await db.productView.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: 'desc' },
      take: limit * 2,
      select: {
        productId: true,
      },
    });

    const uniqueProductIds = [...new Set(recentViews.map((view) => view.productId))].slice(0, limit);
    const allProducts = await getAllProducts();
    const productMap = new Map(allProducts.map((product) => [product.id, product]));
    const products = uniqueProductIds
      .map((id) => productMap.get(id))
      .filter(Boolean);

    return NextResponse.json({
      success: true,
      products,
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json({ success: false, error: error.message, products: [] }, { status: error.status });
    }

    console.error('Recently viewed API error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to get recently viewed products',
        products: [],
      },
      { status: 500 },
    );
  }
}
