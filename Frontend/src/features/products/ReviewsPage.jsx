import { toast } from 'sonner'
import { Check, X } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { updateReviewStatus, deleteReview } from '@/store/slices/reviewsSlice'
import { selectProducts } from '@/store/selectors'
import { formatRelative } from '@/lib/formatters'

export default function ReviewsPage() {
  const dispatch = useAppDispatch()
  const reviews = useAppSelector((s) => s.reviews.items)
  const products = useAppSelector(selectProducts)

  const getProductName = (id) => products.find((p) => p.id === id)?.name || 'Unknown'

  const columns = [
    { header: 'Product', render: (r) => getProductName(r.productId) },
    { header: 'Customer', key: 'customerName' },
    { header: 'Rating', render: (r) => '⭐'.repeat(r.rating) },
    { header: 'Comment', key: 'comment', render: (r) => <span className="max-w-xs truncate block">{r.comment}</span> },
    { header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { header: 'Date', render: (r) => formatRelative(r.createdAt) },
    {
      header: 'Actions',
      render: (r) => (
        <div className="flex gap-1">
          {r.status === 'pending' && (
            <>
              <Button variant="ghost" size="icon" onClick={() => { dispatch(updateReviewStatus({ id: r.id, status: 'approved' })); toast.success('Review approved') }}>
                <Check className="h-4 w-4 text-green-600" />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => { dispatch(updateReviewStatus({ id: r.id, status: 'rejected' })); toast.success('Review rejected') }}>
                <X className="h-4 w-4 text-destructive" />
              </Button>
            </>
          )}
          <Button variant="ghost" size="sm" className="text-destructive" onClick={() => { dispatch(deleteReview(r.id)); toast.success('Review deleted') }}>
            Delete
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader title="Product Reviews" description="Moderate customer product reviews" />
      <DataTable data={reviews} columns={columns} searchKey="customerName" searchPlaceholder="Search reviews..." />
    </div>
  )
}
