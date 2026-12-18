import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import api from '../services/api';
import type { Order } from '../types';
import { Loader } from '../components/Common';
import OrderDetails from '../components/OrderDetails';
import { formatDate, formatPrice } from '../utils/format';
import { usePageTitle } from '../utils/usePageTitle';

const OrderReceivedPage = () => {
  usePageTitle('Order received');
  const { id } = useParams();
  const [params] = useSearchParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api
      .get(`/orders/${id}`, { params: { key: params.get('key') } })
      .then((r) => setOrder(r.data.data))
      .catch(() => setFailed(true));
  }, [id, params]);

  if (failed) {
    return (
      <div className="container page-pad">
        <h1 className="page-heading">Order not found</h1>
        <p>
          We could not find this order. <Link to="/my-account">View your orders</Link>
        </p>
      </div>
    );
  }
  if (!order) return <div className="page-pad"><Loader /></div>;

  return (
    <div className="container page-pad order-received">
      <h1 className="page-heading">Order received</h1>
      <p className="thankyou">
        {order.status === 'pending' ? 'Your order is awaiting payment.' : 'Thank you. Your order has been received.'}
      </p>
      <ul className="order-overview">
        <li>
          Order number: <strong>{order.orderNumber}</strong>
        </li>
        <li>
          Date: <strong>{formatDate(order.createdAt)}</strong>
        </li>
        <li>
          Email: <strong>{order.email}</strong>
        </li>
        <li>
          Total: <strong>{formatPrice(order.total)}</strong>
        </li>
        <li>
          Payment method: <strong>{order.paymentMethod === 'cod' ? 'Cash on delivery' : 'Razorpay'}</strong>
        </li>
      </ul>
      {order.paymentMethod === 'cod' && <p>Pay with cash upon delivery.</p>}
      <OrderDetails order={order} />
      <p className="section-cta">
        <Link to="/shop-cakes" className="btn">
          Continue shopping
        </Link>
      </p>
    </div>
  );
};

export default OrderReceivedPage;
