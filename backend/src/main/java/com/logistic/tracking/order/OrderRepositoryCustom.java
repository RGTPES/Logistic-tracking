package com.logistic.tracking.order;

import java.util.List;
import java.util.UUID;

public interface OrderRepositoryCustom {

    List<Order> findFilteredOrders(UUID shipperId, OrderStatus status, String searchPattern);
}
