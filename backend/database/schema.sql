-- ============================================================
-- Rohab Decor & Event - Full MySQL Schema
-- Normalized relational schema with FKs, indexes, transactions
-- ============================================================

CREATE TABLE IF NOT EXISTS roles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE,
  description VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS permissions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  description VARCHAR(255) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id INT NOT NULL,
  permission_id INT NOT NULL,
  PRIMARY KEY (role_id, permission_id),
  FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
  FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  phone VARCHAR(40) NULL,
  password_hash VARCHAR(255) NOT NULL,
  role_id INT NOT NULL,
  staff_id INT NULL,
  is_active TINYINT(1) DEFAULT 1,
  last_login TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role_id),
  FOREIGN KEY (role_id) REFERENCES roles(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS customers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  phone VARCHAR(40) NOT NULL,
  email VARCHAR(150) NULL,
  address VARCHAR(255) NULL,
  additional_contact VARCHAR(255) NULL,
  preferred_contact_method VARCHAR(30) DEFAULT 'phone',
  notes TEXT NULL,
  registration_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_customers_phone (phone),
  INDEX idx_customers_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS services (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  slug VARCHAR(150) NOT NULL UNIQUE,
  short_description VARCHAR(500) NULL,
  description TEXT NULL,
  image_path VARCHAR(255) NULL,
  icon VARCHAR(50) NULL,
  price DECIMAL(12,2) NULL,
  is_active TINYINT(1) DEFAULT 1,
  sort_order INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS service_packages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  description TEXT NULL,
  price DECIMAL(12,2) NULL,
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS event_types (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  is_active TINYINT(1) DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS bookings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  reference VARCHAR(40) NOT NULL UNIQUE,
  customer_id INT NOT NULL,
  event_type VARCHAR(100) NULL,
  event_date DATE NULL,
  event_start_time TIME NULL,
  event_end_time TIME NULL,
  event_venue VARCHAR(200) NULL,
  venue_address VARCHAR(255) NULL,
  expected_guests INT NULL,
  event_description TEXT NULL,
  special_requirements TEXT NULL,
  decoration_style VARCHAR(255) NULL,
  estimated_budget DECIMAL(12,2) NULL,
  preferred_package_id INT NULL,
  additional_notes TEXT NULL,
  reference_image_path VARCHAR(255) NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Pending',
  internal_notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_bookings_status (status),
  INDEX idx_bookings_date (event_date),
  INDEX idx_bookings_customer (customer_id),
  FOREIGN KEY (customer_id) REFERENCES customers(id),
  FOREIGN KEY (preferred_package_id) REFERENCES service_packages(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS booking_services (
  booking_id INT NOT NULL,
  service_id INT NOT NULL,
  PRIMARY KEY (booking_id, service_id),
  FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
  FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS quotations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  booking_id INT NOT NULL,
  reference VARCHAR(40) NOT NULL UNIQUE,
  discount DECIMAL(12,2) DEFAULT 0,
  additional_costs DECIMAL(12,2) DEFAULT 0,
  total_amount DECIMAL(12,2) DEFAULT 0,
  deposit_required DECIMAL(12,2) DEFAULT 0,
  payment_terms VARCHAR(255) NULL,
  expiry_date DATE NULL,
  notes TEXT NULL,
  status VARCHAR(30) DEFAULT 'Draft',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_quotations_booking (booking_id),
  FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS quotation_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  quotation_id INT NOT NULL,
  service_name VARCHAR(200) NULL,
  description VARCHAR(500) NULL,
  quantity DECIMAL(10,2) DEFAULT 1,
  unit_price DECIMAL(12,2) DEFAULT 0,
  line_total DECIMAL(12,2) DEFAULT 0,
  FOREIGN KEY (quotation_id) REFERENCES quotations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS events (
  id INT AUTO_INCREMENT PRIMARY KEY,
  event_code VARCHAR(40) NOT NULL UNIQUE,
  booking_id INT NULL,
  customer_id INT NOT NULL,
  event_name VARCHAR(200) NOT NULL,
  event_type VARCHAR(100) NULL,
  event_date DATE NOT NULL,
  start_time TIME NULL,
  end_time TIME NULL,
  venue VARCHAR(200) NULL,
  location VARCHAR(255) NULL,
  event_budget DECIMAL(12,2) DEFAULT 0,
  status VARCHAR(40) NOT NULL DEFAULT 'Planned',
  internal_notes TEXT NULL,
  bom_status VARCHAR(20) NOT NULL DEFAULT 'Not Submitted',
  bom_submitted_by INT NULL,
  bom_submitted_at TIMESTAMP NULL,
  bom_reviewed_by INT NULL,
  bom_reviewed_at TIMESTAMP NULL,
  bom_review_notes TEXT NULL,
  bom_returned_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_events_date (event_date),
  INDEX idx_events_status (status),
  INDEX idx_events_customer (customer_id),
  FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE SET NULL,
  FOREIGN KEY (customer_id) REFERENCES customers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS event_services (
  event_id INT NOT NULL,
  service_id INT NOT NULL,
  PRIMARY KEY (event_id, service_id),
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS staff (
  id INT AUTO_INCREMENT PRIMARY KEY,
  employee_code VARCHAR(40) NOT NULL UNIQUE,
  full_name VARCHAR(150) NOT NULL,
  phone VARCHAR(40) NULL,
  email VARCHAR(150) NULL,
  address VARCHAR(255) NULL,
  profile_image_path VARCHAR(255) NULL,
  position VARCHAR(100) NULL,
  department VARCHAR(100) NULL,
  skills VARCHAR(255) NULL,
  employment_date DATE NULL,
  employment_status VARCHAR(30) DEFAULT 'Active',
  emergency_contact VARCHAR(150) NULL,
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS staff_availability (
  id INT AUTO_INCREMENT PRIMARY KEY,
  staff_id INT NOT NULL,
  start_date DATETIME NOT NULL,
  end_date DATETIME NOT NULL,
  availability_type VARCHAR(30) DEFAULT 'Leave',
  notes VARCHAR(255) NULL,
  FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE,
  INDEX idx_staff_avail (staff_id, start_date, end_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS staff_assignments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  event_id INT NOT NULL,
  staff_id INT NOT NULL,
  assigned_role VARCHAR(100) NULL,
  responsibility VARCHAR(255) NULL,
  start_datetime DATETIME NULL,
  end_datetime DATETIME NULL,
  task_deadline DATETIME NULL,
  instructions TEXT NULL,
  status VARCHAR(30) DEFAULT 'Assigned',
  response_status VARCHAR(20) NOT NULL DEFAULT 'Pending',
  rejection_reason TEXT NULL,
  responded_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE,
  INDEX idx_assign_event (event_id),
  INDEX idx_assign_staff (staff_id, start_datetime, end_datetime)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS event_tasks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  event_id INT NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NULL,
  assigned_staff_id INT NULL,
  deadline DATETIME NULL,
  priority VARCHAR(20) DEFAULT 'Medium',
  status VARCHAR(30) NOT NULL DEFAULT 'Not Started',
  internal_notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  FOREIGN KEY (assigned_staff_id) REFERENCES staff(id) ON DELETE SET NULL,
  INDEX idx_tasks_event (event_id),
  INDEX idx_tasks_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS event_progress_updates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  event_id INT NOT NULL,
  task_id INT NULL,
  staff_id INT NOT NULL,
  description TEXT NULL,
  category VARCHAR(60) DEFAULT 'Work in Progress',
  progress_status VARCHAR(30) DEFAULT 'In Progress',
  management_comment TEXT NULL,
  flagged TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  FOREIGN KEY (task_id) REFERENCES event_tasks(id) ON DELETE SET NULL,
  FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE,
  INDEX idx_progress_event (event_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS event_progress_media (
  id INT AUTO_INCREMENT PRIMARY KEY,
  progress_update_id INT NULL,
  event_id INT NOT NULL,
  task_id INT NULL,
  staff_id INT NOT NULL,
  original_filename VARCHAR(255) NULL,
  stored_filename VARCHAR(255) NOT NULL,
  storage_path VARCHAR(500) NOT NULL,
  thumbnail_path VARCHAR(500) NULL,
  media_type VARCHAR(20) NOT NULL,
  mime_type VARCHAR(100) NULL,
  file_size BIGINT NULL,
  uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP NOT NULL,
  deletion_status VARCHAR(20) DEFAULT 'active',
  FOREIGN KEY (progress_update_id) REFERENCES event_progress_updates(id) ON DELETE CASCADE,
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE,
  INDEX idx_media_expiry (deletion_status, expires_at),
  INDEX idx_media_event (event_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS media_retention_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  media_id INT NULL,
  deletion_attempted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  deletion_completed_at TIMESTAMP NULL,
  deletion_status VARCHAR(30) DEFAULT 'pending',
  error_message TEXT NULL,
  INDEX idx_retention_media (media_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS inventory_categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  description VARCHAR(255) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS inventory_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  item_code VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  category_id INT NULL,
  description TEXT NULL,
  image_path VARCHAR(255) NULL,
  total_quantity INT DEFAULT 0,
  available_quantity INT DEFAULT 0,
  reserved_quantity INT DEFAULT 0,
  damaged_quantity INT DEFAULT 0,
  maintenance_quantity INT DEFAULT 0,
  unit VARCHAR(30) DEFAULT 'pcs',
  purchase_cost DECIMAL(12,2) DEFAULT 0,
  supplier VARCHAR(150) NULL,
  purchase_date DATE NULL,
  minimum_stock_level INT DEFAULT 0,
  storage_location VARCHAR(150) NULL,
  item_condition VARCHAR(30) DEFAULT 'Good',
  is_consumable TINYINT(1) DEFAULT 0,
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES inventory_categories(id) ON DELETE SET NULL,
  INDEX idx_inv_cat (category_id),
  INDEX idx_inv_available (available_quantity)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Bill of Materials (BoM): materials list staff prepare for an assigned event
CREATE TABLE IF NOT EXISTS event_bom_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  event_id INT NOT NULL,
  item_id INT NULL,
  material_name VARCHAR(150) NOT NULL,
  unit VARCHAR(20) DEFAULT 'pcs',
  quantity_required DECIMAL(10,2) NOT NULL DEFAULT 1,
  quantity_prepared DECIMAL(10,2) NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'Pending',
  notes TEXT NULL,
  prepared_by_staff_id INT NULL,
  prepared_at TIMESTAMP NULL,
  created_by_user_id INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  FOREIGN KEY (item_id) REFERENCES inventory_items(id) ON DELETE SET NULL,
  FOREIGN KEY (prepared_by_staff_id) REFERENCES staff(id) ON DELETE SET NULL,
  INDEX idx_bom_event (event_id),
  INDEX idx_bom_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS inventory_transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  item_id INT NOT NULL,
  quantity INT NOT NULL,
  movement_type VARCHAR(40) NOT NULL,
  date DATETIME DEFAULT CURRENT_TIMESTAMP,
  related_event_id INT NULL,
  responsible_staff_id INT NULL,
  recorded_by_user_id INT NULL,
  notes VARCHAR(500) NULL,
  FOREIGN KEY (item_id) REFERENCES inventory_items(id) ON DELETE CASCADE,
  FOREIGN KEY (related_event_id) REFERENCES events(id) ON DELETE SET NULL,
  INDEX idx_trans_item (item_id),
  INDEX idx_trans_type (movement_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS equipment_reservations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  event_id INT NOT NULL,
  item_id INT NOT NULL,
  quantity INT NOT NULL,
  reserved_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  start_datetime DATETIME NULL,
  end_datetime DATETIME NULL,
  status VARCHAR(30) DEFAULT 'Reserved',
  notes VARCHAR(255) NULL,
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  FOREIGN KEY (item_id) REFERENCES inventory_items(id) ON DELETE CASCADE,
  INDEX idx_res_event (event_id),
  INDEX idx_res_item (item_id, start_datetime, end_datetime)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS equipment_returns (
  id INT AUTO_INCREMENT PRIMARY KEY,
  reservation_id INT NOT NULL,
  item_id INT NOT NULL,
  quantity_returned INT NOT NULL,
  damaged_quantity INT DEFAULT 0,
  lost_quantity INT DEFAULT 0,
  `condition` VARCHAR(30) DEFAULT 'Good',
  returned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  inspected_by_user_id INT NULL,
  notes VARCHAR(500) NULL,
  FOREIGN KEY (reservation_id) REFERENCES equipment_reservations(id) ON DELETE CASCADE,
  FOREIGN KEY (item_id) REFERENCES inventory_items(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS vehicles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  vehicle_code VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  plate_number VARCHAR(40) NULL,
  vehicle_type VARCHAR(60) NULL,
  capacity VARCHAR(100) NULL,
  driver_name VARCHAR(150) NULL,
  status VARCHAR(30) DEFAULT 'Available',
  maintenance_date DATE NULL,
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS vehicle_assignments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  event_id INT NOT NULL,
  vehicle_id INT NOT NULL,
  driver_name VARCHAR(150) NULL,
  equipment_transported VARCHAR(255) NULL,
  departure_time DATETIME NULL,
  expected_arrival DATETIME NULL,
  return_time DATETIME NULL,
  status VARCHAR(30) DEFAULT 'Assigned',
  notes VARCHAR(255) NULL,
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE,
  INDEX idx_veh_assign (vehicle_id, departure_time, return_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS payments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INT NOT NULL,
  event_id INT NULL,
  booking_id INT NULL,
  quotation_id INT NULL,
  amount DECIMAL(12,2) NOT NULL,
  payment_date DATE NULL,
  payment_method VARCHAR(40) DEFAULT 'Cash',
  transaction_reference VARCHAR(100) NULL,
  notes VARCHAR(500) NULL,
  recorded_by_user_id INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id),
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE SET NULL,
  FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE SET NULL,
  FOREIGN KEY (quotation_id) REFERENCES quotations(id) ON DELETE SET NULL,
  INDEX idx_pay_customer (customer_id),
  INDEX idx_pay_event (event_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS invoices (
  id INT AUTO_INCREMENT PRIMARY KEY,
  invoice_number VARCHAR(40) NOT NULL UNIQUE,
  booking_id INT NULL,
  event_id INT NULL,
  customer_id INT NOT NULL,
  quotation_id INT NULL,
  amount DECIMAL(12,2) DEFAULT 0,
  status VARCHAR(30) DEFAULT 'Unpaid',
  issue_date DATE NULL,
  due_date DATE NULL,
  notes VARCHAR(500) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id),
  FOREIGN KEY (quotation_id) REFERENCES quotations(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS expenses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  event_id INT NULL,
  category VARCHAR(60) NOT NULL,
  description VARCHAR(500) NULL,
  amount DECIMAL(12,2) NOT NULL,
  expense_date DATE NULL,
  payment_method VARCHAR(40) DEFAULT 'Cash',
  receipt_path VARCHAR(255) NULL,
  recorded_by_user_id INT NULL,
  notes VARCHAR(500) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE SET NULL,
  INDEX idx_exp_event (event_id),
  INDEX idx_exp_cat (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS gallery_categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS gallery_images (
  id INT AUTO_INCREMENT PRIMARY KEY,
  category_id INT NULL,
  title VARCHAR(200) NULL,
  description TEXT NULL,
  file_path VARCHAR(500) NOT NULL,
  thumbnail_path VARCHAR(500) NULL,
  media_type VARCHAR(20) DEFAULT 'image',
  source_type VARCHAR(20) DEFAULT 'upload',
  external_video_url VARCHAR(500) NULL,
  external_video_id VARCHAR(100) NULL,
  mime_type VARCHAR(100) NULL,
  is_approved TINYINT(1) DEFAULT 1,
  sort_order INT DEFAULT 0,
  uploaded_by_user_id INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES gallery_categories(id) ON DELETE SET NULL,
  INDEX idx_gallery_cat (category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  role_id INT NULL,
  type VARCHAR(60) NULL,
  title VARCHAR(200) NULL,
  message TEXT NULL,
  related_entity VARCHAR(60) NULL,
  related_id INT NULL,
  is_read TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notif_user (user_id, is_read),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS activity_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  action VARCHAR(100) NULL,
  entity VARCHAR(60) NULL,
  entity_id INT NULL,
  description VARCHAR(500) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_activity (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS business_settings (
  setting_key VARCHAR(100) PRIMARY KEY,
  setting_value TEXT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS contact_messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NULL,
  phone VARCHAR(40) NULL,
  email VARCHAR(150) NULL,
  subject VARCHAR(200) NULL,
  event_type VARCHAR(100) NULL,
  event_date DATE NULL,
  message TEXT NULL,
  is_read TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS progress_categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(60) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS reviews (
  id INT AUTO_INCREMENT PRIMARY KEY,
  customer_name VARCHAR(150) NOT NULL,
  event_type VARCHAR(100) NULL,
  rating TINYINT NOT NULL DEFAULT 5,
  review_text TEXT NULL,
  photo_path VARCHAR(500) NULL,
  is_approved TINYINT(1) DEFAULT 0,
  is_published TINYINT(1) DEFAULT 1,
  is_featured TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_reviews_public (is_approved, is_published)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS faqs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  question VARCHAR(300) NOT NULL,
  answer TEXT NULL,
  sort_order INT DEFAULT 0,
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;