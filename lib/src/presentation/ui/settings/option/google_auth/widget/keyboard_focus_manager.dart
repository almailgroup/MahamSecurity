// File: lib/src/utils/keyboard_manager/keyboard_focus_manager.dart
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

class KeyboardFocusManager with WidgetsBindingObserver {
  static KeyboardFocusManager? _instance;

  static KeyboardFocusManager get instance => _instance ??= KeyboardFocusManager._();

  KeyboardFocusManager._();

  FocusNode? _lastFocusedNode;
  bool _wasKeyboardVisible = false;
  bool _isInitialized = false;
  BuildContext? _context;

  // Map to track registered focus nodes and their listeners
  final Map<FocusNode, VoidCallback> _registeredNodes = {};

  /// Initialize the manager - call this in your main app widget
  void initialize(BuildContext context) {
    if (!_isInitialized) {
      _context = context;
      WidgetsBinding.instance.addObserver(this);
      _isInitialized = true;
    }
  }

  /// Dispose the manager - call this when app is closing
  void dispose() {
    if (_isInitialized) {
      // Remove all registered listeners
      _registeredNodes.forEach((node, listener) {
        node.removeListener(listener);
      });
      _registeredNodes.clear();

      WidgetsBinding.instance.removeObserver(this);
      _isInitialized = false;
      _context = null;
    }
  }

  /// Register a focus node to be managed
  void registerFocusNode(FocusNode focusNode) {
    // Don't register if already registered
    if (_registeredNodes.containsKey(focusNode)) {
      return;
    }

    // Create listener and store it
    void listener() {
      if (focusNode.hasFocus) {
        _lastFocusedNode = focusNode;
      }
    }

    _registeredNodes[focusNode] = listener;
    focusNode.addListener(listener);
  }

  /// Unregister a focus node
  void unregisterFocusNode(FocusNode focusNode) {
    final listener = _registeredNodes.remove(focusNode);
    if (listener != null) {
      focusNode.removeListener(listener);
    }
  }

  /// Manually set the last focused node (useful for dynamic forms)
  void setLastFocusedNode(FocusNode? focusNode) {
    _lastFocusedNode = focusNode;
  }

  /// Force keyboard to show for the given focus node
  void forceKeyboardShow(FocusNode? focusNode) {
    final targetNode = focusNode ?? _lastFocusedNode;

    if (targetNode != null && _context != null) {
      _forceKeyboardForNode(targetNode);
    }
  }

  void _forceKeyboardForNode(FocusNode focusNode) {
    if (_context != null) {
      // Unfocus first to reset state
      focusNode.unfocus();

      // Refocus and show keyboard
      Future.delayed(const Duration(milliseconds: 50), () {
        if (_context != null && !focusNode.hasFocus) {
          focusNode.requestFocus();

          // Force keyboard display
          Future.delayed(const Duration(milliseconds: 100), () {
            if (_context != null && focusNode.hasFocus) {
              _invokeKeyboardShow();
            }
          });
        }
      });
    }
  }

  void _invokeKeyboardShow() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      try {
        SystemChannels.textInput.invokeMethod('TextInput.show');
      } catch (e) {
        // Fallback - try to refocus
        _lastFocusedNode?.requestFocus();
      }
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (_context == null) return;

    switch (state) {
      case AppLifecycleState.paused:
      case AppLifecycleState.inactive:
        // Store if keyboard was visible
        //   _wasKeyboardVisible = MediaQuery.of(_context!).viewInsets.bottom > 0;
        _wasKeyboardVisible = true;
        break;

      case AppLifecycleState.resumed:
        if (_wasKeyboardVisible && _lastFocusedNode != null) {
          _restoreKeyboardFocus();
        }
        break;

      case AppLifecycleState.detached:
      case AppLifecycleState.hidden:
        break;
    }
  }

  void _restoreKeyboardFocus() {
    // First attempt
    Future.delayed(const Duration(milliseconds: 100), () {
      if (_context != null && _lastFocusedNode != null) {
        _forceKeyboardForNode(_lastFocusedNode!);
      }
    });

    // Fallback attempt
    Future.delayed(const Duration(milliseconds: 500), () {
      if (_context != null && _lastFocusedNode != null && !_lastFocusedNode!.hasFocus) {
        _forceKeyboardForNode(_lastFocusedNode!);
      }
    });
  }
}
