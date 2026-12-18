/** Default site settings, taken from the content of callforcake.com. */
export const DEFAULT_SETTINGS = {
  topBarMessage:
    'Welcome to CallforCake. Kindly note, currently we only delivery to Coimbatore location!. Thank you for your love and support.',
  email: 'orders@callforcake.com',
  phones: ['+91 86753 23232', '+91 89733 23232'],
  facebook: 'https://www.facebook.com/CallForCake/',
  instagram: 'https://www.instagram.com/callforcake/',
  copyright: 'All right reserved by Call For Cake',
  slides: [
    {
      image: '/uploads/site/slide-1.webp',
      subtitle: 'Christmas & New Year Specials',
      title: 'Make Your Festive Season Sweet!',
      link: '/product-category/christmas-cakes',
    },
    {
      image: '/uploads/site/slide-2.webp',
      subtitle: 'A Timeless Christmas Tradition',
      title: 'Celebrate with Our Rich Plum Cake!',
      link: '/product/plum-cake',
    },
  ],
  stores: [
    {
      name: 'Sivananda Colony',
      address: '#63-1, Rajunaidu Street, Tatabad, Sivananda Colony - 641012.',
      phone: '0422-4376161',
      mapUrl: 'https://maps.app.goo.gl/TU1uoTRMS4h6JVuU6',
    },
    {
      name: 'GN Mills',
      address: 'No.3, VCS Nagar 2nd Street, MTP Road, GN Mills - 641029.',
      phone: '0422- 4376165',
      mapUrl: 'https://maps.app.goo.gl/BbGi3wuBWJULhtAN6',
    },
    {
      name: 'Mathampalayam',
      address: '4/766 - 5, Mathampalayam, Bilichi, Coimbatore - 641019.',
      phone: '9940418608',
      mapUrl: 'https://maps.app.goo.gl/ta29icMLgqZHDVgN8',
    },
    {
      name: 'Ganapathy',
      address: 'Amman complex, Bharathi Nagar, Gandhipuram, Coimbatore - 641006.',
      phone: '0422-4391661',
      mapUrl: 'https://maps.app.goo.gl/koS8u11hvAH5UMFd9',
    },
    {
      name: 'Thudiyalur',
      address: 'Sree Saravana Complex, #04/G2, MTP Road, Thudiyalur - 641034.',
      phone: '0422-4204640',
      mapUrl: 'https://maps.app.goo.gl/7aJgW3wj4x1y9DUZ8',
    },
    {
      name: 'Mettupalayam',
      address:
        '12M12, Housing Unit 1st Street, Chickadasampalayam, Near Municipality Office, Coimbatore, Tamil Nadu, 641301',
      phone: '04254-450093',
      mapUrl: 'https://maps.app.goo.gl/KrAs3v2uXBma97wH7',
    },
  ],
  homeSections: {
    seasonal: {
      enabled: true,
      title: 'Christmas & New Year Cakes',
      text: 'Order Plum Cake and Tea Cake in Coimbatore, with or without icing.',
      category: 'christmas-cakes',
      linkLabel: 'Shop Christmas & New Year cakes',
    },
    featured: {
      title: 'Fresh Cake Delivery in Coimbatore',
      text: 'Swift and scrumptious cake delivery at your doorstep in 4hrs.',
    },
    tabs: {
      title: 'Delicious Cakes for Every Celebration!',
      text: 'Whether it’s a birthday, anniversary, or just because, our handcrafted cakes are made to delight. Explore our wide range of flavors and custom designs!',
    },
  },
  delivery: {
    // Coimbatore district PIN codes start with 641 (Mettupalayam is 641301).
    serviceablePincodes: ['641*'],
    deliveryCharge: 0,
    freeDeliveryAbove: 0,
    leadTimeHours: 4,
    maxDaysAhead: 30,
    timeSlots: [
      '09:00 AM - 12:00 PM',
      '12:00 PM - 03:00 PM',
      '03:00 PM - 06:00 PM',
      '06:00 PM - 09:00 PM',
    ],
    pickupSlots: [
      '10:00 AM - 12:00 PM',
      '12:00 PM - 02:00 PM',
      '02:00 PM - 04:00 PM',
      '04:00 PM - 06:00 PM',
      '06:00 PM - 08:00 PM',
      '08:00 PM - 10:00 PM',
    ],
    closedDates: [] as string[],
  },
};
