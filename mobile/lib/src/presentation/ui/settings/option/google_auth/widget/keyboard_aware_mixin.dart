import 'package:flutter/material.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/widget/keyboard_focus_manager.dart';

mixin KeyboardAwareMixin<T extends StatefulWidget> on State<T> {
  final List<FocusNode> _managedFocusNodes = [];

  @override
  void initState() {
    super.initState();
    // Initialize the global manager if not already done
    WidgetsBinding.instance.addPostFrameCallback((_) {
      KeyboardFocusManager.instance.initialize(context);
    });
  }

  /// Register a focus node for keyboard management
  void registerKeyboardFocus(FocusNode focusNode) {
    _managedFocusNodes.add(focusNode);
    KeyboardFocusManager.instance.registerFocusNode(focusNode);
  }

  /// Show keyboard for a specific focus node
  void showKeyboardFor(FocusNode focusNode) {
    KeyboardFocusManager.instance.forceKeyboardShow(focusNode);
  }

  /// Show keyboard for currently focused field
  void showKeyboard() {
    KeyboardFocusManager.instance.forceKeyboardShow(null);
  }

  @override
  void dispose() {
    // Focus nodes will be disposed by their respective widgets
    _managedFocusNodes.clear();
    super.dispose();
  }
}
