import { Link } from 'react-router-dom';
import type { Address, Order } from '../types';
import { formatDeliveryDate, formatPrice, INDIAN_STATES, STATUS_LABELS } from '../utils/format';

export const AddressBlock = ({ a }: { a?: Partial<Address> }) =>
  a && a.firstName ? (
    <address>
      {a.firstName} {a.lastName}
      {a.company && <><br />{a.company}</>}
      {a.address1 && <><br />{a.address1}</>}
      {a.address2 && <><br />{a.address2}</>}
      {a.city && <><br />{a.city} {a.postcode}</>}
      {a.state && <><br />{INDIAN_STATES[a.state] || a.state}</>}
      {a.phone && <><br />{a.phone}</>}
    </address>
  ) : (
    <address>—</address>
  );

const OrderDetails = ({ order }: { order: Order }) => (
  <div className="order-details">
    <h2>Order details</h2>
    <table className="order-table">
      <thead>
        <tr>
          <th>Product</th>
          <th>Total</th>
        </tr>
      </thead>
      <tbody>
        {order.items.map((i, idx) => (
          <tr key={idx}>
            <td>
              <Link to={`/product/${i.slug}`}>{i.name}</Link> <strong>× {i.quantity}</strong>
              <ul className="item-meta">
                {Object.entries(i.attributes || {}).map(([k, v]) => (
                  <li key={k}>
                    {k}: {v}
                  </li>
                ))}
              </ul>
            </td>
            <td>{formatPrice(i.total)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th>Subtotal:</th>
          <td>{formatPrice(order.subtotal)}</td>
        </tr>
        <tr>
          <th>{order.fulfilment === 'pickup' ? 'Pickup:' : 'Delivery:'}</th>
          <td>{order.shippingTotal ? formatPrice(order.shippingTotal) : 'Free'}</td>
        </tr>
        <tr>
          <th>Payment method:</th>
          <td>
            {order.paymentMethod === 'cod' ? 'Cash on delivery' : 'Razorpay'}
            {order.paymentStatus === 'paid' && ' (paid)'}
          </td>
        </tr>
        <tr className="grand">
          <th>Total:</th>
          <td>{formatPrice(order.total)}</td>
        </tr>
        <tr>
          <th>Status:</th>
          <td>{STATUS_LABELS[order.status] || order.status}</td>
        </tr>
      </tfoot>
    </table>

    <div className="order-columns">
      <section>
        <h3>{order.fulfilment === 'pickup' ? 'Pickup' : 'Delivery'} schedule</h3>
        <p>
          {formatDeliveryDate(order.deliveryDate)}
          <br />
          {order.deliveryTime}
        </p>
        {order.note && (
          <p>
            <strong>Note:</strong> {order.note}
          </p>
        )}
      </section>
      <section>
        {order.fulfilment === 'pickup' ? (
          <>
            <h3>Pickup location</h3>
            <address>
              <strong>{order.pickupLocation?.name}</strong>
              <br />
              {order.pickupLocation?.address}
              <br />
              {order.pickupLocation?.phone}
            </address>
          </>
        ) : (
          <>
            <h3>Shipping address</h3>
            <AddressBlock a={order.shippingAddress} />
          </>
        )}
      </section>
      <section>
        <h3>Billing details</h3>
        <AddressBlock a={order.billingAddress} />
        <p>{order.email}</p>
      </section>
    </div>
  </div>
);

export default OrderDetails;
