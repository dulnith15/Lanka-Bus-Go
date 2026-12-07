export type Language = 'si' | 'en';

export type BusType =
  | 'Highway Express'
  | 'Super Luxury A/C'
  | 'Luxury A/C'
  | 'Semi-Luxury'
  | 'Normal CTB';

export type StopType = 'origin' | 'intermediate' | 'destination' | 'rest_area' | 'interchange';

export interface RouteStop {
  nameEn: string;
  nameSi: string;
  cityEn: string;
  citySi: string;
  time: string; // Arrival time
  departureTime?: string; // Departure time from stop
  haltDurationMin?: number; // Minutes bus halts at stop
  distanceKm: number;
  stopType?: StopType;
  fareFromStart?: number;
  landmarkEn?: string;
  landmarkSi?: string;
}

export interface BusService {
  id: string;
  routeNumber: string;
  serviceName: {
    en: string;
    si: string;
  };
  operator: string;
  busType: BusType;
  plateNumber: string;
  origin: {
    en: string;
    si: string;
    terminalEn: string;
    terminalSi: string;
  };
  destination: {
    en: string;
    si: string;
    terminalEn: string;
    terminalSi: string;
  };
  departureTime: string;
  arrivalTime: string;
  duration: string;
  totalDistanceKm: number;
  intermediateCitiesEn: string[];
  intermediateCitiesSi: string[];
  price: number;
  totalSeats: number;
  bookedSeats: number[];
  femaleReservedSeats: number[];
  amenities: string[];
  rating: number;
  reviewCount: number;
  stops: RouteStop[];
  isExpressway: boolean;
  frequencyEn: string;
  frequencySi: string;
  currentProgress: number; // 0-100%
  currentStatusEn: string;
  currentStatusSi: string;
  currentLocationEn: string;
  currentLocationSi: string;
  image?: string;
}

export interface PassengerInfo {
  fullName: string;
  phone: string;
  nicOrPassport: string;
  email: string;
  boardingPoint: string;
  dropPoint: string;
  specialNotes?: string;
}

export interface BookingFare {
  seatPriceTotal: number;
  highwayToll: number;
  serviceFee: number;
  passengerInsurance: number;
  discount: number;
  totalAmount: number;
}

export interface Booking {
  referenceId: string;
  busId: string;
  service: BusService;
  travelDate: string;
  seats: number[];
  passenger: PassengerInfo;
  fare: BookingFare;
  paymentMethod: 'Card' | 'Genie' | 'Koko' | 'Cash at Counter';
  status: 'Confirmed' | 'Completed' | 'Cancelled';
  bookingTimestamp: string;
}
