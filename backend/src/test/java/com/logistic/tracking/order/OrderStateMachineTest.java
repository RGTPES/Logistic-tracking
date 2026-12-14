package com.logistic.tracking.order;

import com.logistic.tracking.common.exception.AppException;
import com.logistic.tracking.user.UserRole;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class OrderStateMachineTest {

    private final OrderStateMachine stateMachine = new OrderStateMachine();

    @Test
    void canAssignShipper_allowsPendingAssignedAndFailedOnly() {
        assertTrue(stateMachine.canAssignShipper(OrderStatus.PENDING));
        assertTrue(stateMachine.canAssignShipper(OrderStatus.ASSIGNED));
        assertTrue(stateMachine.canAssignShipper(OrderStatus.FAILED));

        assertFalse(stateMachine.canAssignShipper(OrderStatus.PICKED_UP));
        assertFalse(stateMachine.canAssignShipper(OrderStatus.IN_TRANSIT));
        assertFalse(stateMachine.canAssignShipper(OrderStatus.DELIVERED));
        assertFalse(stateMachine.canAssignShipper(OrderStatus.RETURNED));
        assertFalse(stateMachine.canAssignShipper(OrderStatus.CANCELLED));
    }

    @Test
    void validateTransition_allowsHappyPathTransitionsForPermittedRoles() {
        assertDoesNotThrow(() -> stateMachine.validateTransition(OrderStatus.PENDING, OrderStatus.ASSIGNED, UserRole.ADMIN));
        assertDoesNotThrow(() -> stateMachine.validateTransition(OrderStatus.PENDING, OrderStatus.CANCELLED, UserRole.ADMIN));
        assertDoesNotThrow(() -> stateMachine.validateTransition(OrderStatus.ASSIGNED, OrderStatus.PICKED_UP, UserRole.SHIPPER));
        assertDoesNotThrow(() -> stateMachine.validateTransition(OrderStatus.ASSIGNED, OrderStatus.CANCELLED, UserRole.ADMIN));
        assertDoesNotThrow(() -> stateMachine.validateTransition(OrderStatus.PICKED_UP, OrderStatus.IN_TRANSIT, UserRole.SHIPPER));
        assertDoesNotThrow(() -> stateMachine.validateTransition(OrderStatus.PICKED_UP, OrderStatus.FAILED, UserRole.SHIPPER));
        assertDoesNotThrow(() -> stateMachine.validateTransition(OrderStatus.IN_TRANSIT, OrderStatus.DELIVERED, UserRole.SHIPPER));
        assertDoesNotThrow(() -> stateMachine.validateTransition(OrderStatus.IN_TRANSIT, OrderStatus.FAILED, UserRole.ADMIN));
        assertDoesNotThrow(() -> stateMachine.validateTransition(OrderStatus.FAILED, OrderStatus.ASSIGNED, UserRole.ADMIN));
        assertDoesNotThrow(() -> stateMachine.validateTransition(OrderStatus.FAILED, OrderStatus.RETURNED, UserRole.ADMIN));
    }

    @Test
    void validateTransition_rejectsForbiddenTransitionsForShipper() {
        AppException cancelEx = assertThrows(AppException.class,
                () -> stateMachine.validateTransition(OrderStatus.ASSIGNED, OrderStatus.CANCELLED, UserRole.SHIPPER));
        assertEquals(HttpStatus.FORBIDDEN, cancelEx.getStatus());
        assertEquals("FORBIDDEN_STATUS_TRANSITION", cancelEx.getErrorCode());

        AppException returnEx = assertThrows(AppException.class,
                () -> stateMachine.validateTransition(OrderStatus.FAILED, OrderStatus.RETURNED, UserRole.SHIPPER));
        assertEquals(HttpStatus.FORBIDDEN, returnEx.getStatus());
    }

    @Test
    void validateTransition_rejectsSkippedOrTerminalTransitions() {
        AppException skipped = assertThrows(AppException.class,
                () -> stateMachine.validateTransition(OrderStatus.PENDING, OrderStatus.DELIVERED, UserRole.ADMIN));
        assertEquals(HttpStatus.BAD_REQUEST, skipped.getStatus());
        assertEquals("INVALID_STATUS_TRANSITION", skipped.getErrorCode());

        AppException terminal = assertThrows(AppException.class,
                () -> stateMachine.validateTransition(OrderStatus.DELIVERED, OrderStatus.FAILED, UserRole.ADMIN));
        assertEquals(HttpStatus.BAD_REQUEST, terminal.getStatus());

        AppException sameState = assertThrows(AppException.class,
                () -> stateMachine.validateTransition(OrderStatus.IN_TRANSIT, OrderStatus.IN_TRANSIT, UserRole.SHIPPER));
        assertEquals(HttpStatus.BAD_REQUEST, sameState.getStatus());
    }

    @Test
    void validateReturnRule_enforcesThreeStrikeUnlessExplicitReject() {
        for (int attempts = 0; attempts < OrderStateMachine.MAX_FAILED_ATTEMPTS_BEFORE_RETURN; attempts++) {
            final int count = attempts;
            AppException blocked = assertThrows(AppException.class,
                    () -> stateMachine.validateReturnRule(count, false));
            assertEquals(HttpStatus.BAD_REQUEST, blocked.getStatus());
            assertEquals("RETURN_BLOCKED_THREE_STRIKE", blocked.getErrorCode());
        }

        assertDoesNotThrow(() -> stateMachine.validateReturnRule(3, false));
        assertDoesNotThrow(() -> stateMachine.validateReturnRule(1, true));
    }
}
