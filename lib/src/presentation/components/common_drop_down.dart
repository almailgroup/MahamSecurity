import 'dart:math' as math;
import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class CustomDropDown<T> extends StatefulWidget {
  final T? value;
  final String? hintText;
  final String? labelText;
  final String? noDataText;
  final ValueChanged<T?>? onChanged;
  final List<T> items;
  final FormFieldValidator<T>? validator;
  final FocusNode? focus;
  final VoidCallback? onPressed;
  final VoidCallback? onCannotPick;
  final bool? isReadOnly;
  final bool dropDownPadding;
  final bool canPick;
  final bool enableSearch;
  final EdgeInsetsGeometry? contentPadding;
  final Color? dropDownBorderColor;
  final Color? dropDownFillColor;
  final Color? dropDownListBackgroundColor;
  final Color? fieldBorderColor;
  final String Function(T? value)? itemModel;
  final double optionsMaxHeight;

  const CustomDropDown({
    required this.items,
    required this.value,
    required this.onChanged,
    required this.hintText,
    this.validator,
    this.labelText,
    this.noDataText,
    this.onPressed,
    this.focus,
    this.isReadOnly,
    this.dropDownPadding = true,
    this.enableSearch = false,
    super.key,
    this.canPick = true,
    this.onCannotPick,
    this.contentPadding,
    this.dropDownBorderColor,
    this.dropDownFillColor,
    this.dropDownListBackgroundColor,
    this.fieldBorderColor,
    this.itemModel,
    this.optionsMaxHeight = 240,
  });

  @override
  State<CustomDropDown<T>> createState() => _CustomDropDownState();
}

class _CustomDropDownState<T> extends State<CustomDropDown<T>> {
  late final FocusNode _focus;
  final ValueNotifier<List<T>> _itemList = ValueNotifier([]);
  final ValueNotifier<bool> _isOptionVisible = ValueNotifier(false);
  final GlobalKey<FormState> _key = GlobalKey<FormState>();
  final _controller = TextEditingController();
  final _searchController = TextEditingController();
  final _scrollController = ScrollController();
  T? _selectedItem;

  void _updateSelectedItem(T? value, {bool schedule = false}) {
    _selectedItem = value;
    final text = widget.itemModel?.call(value) ?? (value == null ? '' : value.toString());
    if (_controller.text == text) return;

    void apply() {
      if (!mounted || _controller.text == text) return;
      _controller.value = TextEditingValue(
        text: text,
        selection: TextSelection.collapsed(offset: text.length),
      );
    }

    if (schedule) {
      WidgetsBinding.instance.addPostFrameCallback((_) => apply());
    } else {
      apply();
    }
  }

  void _onSearchChanged(String query) {
    final q = query.trim().toLowerCase();
    if (q.isEmpty) {
      _itemList.value = List.of(widget.items);
    } else {
      _itemList.value = widget.items.where((item) {
        final label = widget.itemModel?.call(item) ?? item.toString();
        return label.toLowerCase().contains(q);
      }).toList();
    }
  }

  void _toggleDropdown() {
    final next = !_isOptionVisible.value;
    if (!next) {
      _searchController.clear();
      _itemList.value = List.of(widget.items);
    } else {
      if (_scrollController.hasClients) {
        _scrollController.jumpTo(0);
      }
    }
    _isOptionVisible.value = next;
  }

  @override
  void initState() {
    _focus = widget.focus ?? FocusNode();
    if (widget.value != null) {
      _updateSelectedItem(widget.items.firstWhereOrNull((element) => element == widget.value) ?? widget.value);
    }
    _itemList.value = List.of(widget.items);
    super.initState();
  }

  @override
  void didUpdateWidget(covariant CustomDropDown<T> oldWidget) {
    super.didUpdateWidget(oldWidget);
    final itemsChanged = !listEquals(oldWidget.items, widget.items);
    if (oldWidget.value != widget.value || itemsChanged) {
      final matchedItem = widget.value == null
          ? null
          : (widget.items.firstWhereOrNull((element) => element == widget.value) ?? widget.value);
      _updateSelectedItem(matchedItem, schedule: true);
    }
    if (itemsChanged) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        _searchController.clear();
        _itemList.value = List.of(widget.items);
      });
    }
  }

  @override
  void dispose() {
    if (widget.focus == null) {
      _focus.dispose();
    }
    _itemList.dispose();
    _isOptionVisible.dispose();
    _controller.dispose();
    _searchController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  void _onOptionSelected(T item) {
    _isOptionVisible.value = false;
    _searchController.clear();
    _itemList.value = List.of(widget.items);
    _updateSelectedItem(item);
    _key.currentState?.validate();
    widget.onChanged?.call(item);
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        if (widget.labelText != null) ...[
          Text(widget.labelText ?? '', style: context.theme.textTheme.titleSmall),
          const Gap(Spacing.small),
        ],
        CommonTextField(
          controller: _controller,
          readOnly: true,
          keyboardType: TextInputType.none,
          validator: (_) => widget.validator?.call(widget.value),
          focusNode: _focus,
          textInputAction: TextInputAction.done,
          onEditingComplete: () => FocusManager.instance.primaryFocus?.unfocus(),
          onTap: () {
            if (widget.canPick) {
              _toggleDropdown();
            } else {
              widget.onCannotPick?.call();
            }
          },
          onTapOutside: (event) => FocusScope.of(context).unfocus(),
          contentPadding: widget.contentPadding,
          fillColor: widget.dropDownFillColor,
          hintText: widget.hintText,
          border: widget.fieldBorderColor != null
              ? OutlineInputBorder(
                  borderSide: BorderSide(color: widget.fieldBorderColor!),
                  borderRadius: ShapeBorderRadius.medium,
                )
              : null,
          enabledBorder: widget.fieldBorderColor != null
              ? OutlineInputBorder(
                  borderSide: BorderSide(color: widget.fieldBorderColor!),
                  borderRadius: ShapeBorderRadius.medium,
                )
              : null,
          suffixIcon: (widget.isReadOnly ?? false)
              ? null
              : Padding(
                  padding: const EdgeInsets.only(right: 2.0),
                  child: ActionIcon(
                    onPressed: (widget.isReadOnly ?? false) || !widget.canPick ? null : _toggleDropdown,
                    icon: ValueListenableBuilder<bool>(
                      valueListenable: _isOptionVisible,
                      builder: (context, isVisible, child) {
                        return AnimatedContainer(
                          duration: const Duration(milliseconds: 100),
                          transform: Matrix4.rotationZ(isVisible ? math.pi / 1 : 0),
                          transformAlignment: Alignment.center,
                          child: SvgImageFromAsset(SvgIcons.icnArrowDown, color: context.colorScheme.onSurface),
                        );
                      },
                    ),
                  ),
                ),
        ),
        ValueListenableBuilder<bool>(
          valueListenable: _isOptionVisible,
          builder: (context, isVisible, _) {
            return Visibility(
              visible: (isVisible && (!(widget.isReadOnly ?? false))),
              child: Padding(
                padding: EdgeInsets.only(
                  bottom: widget.dropDownPadding ? Spacing.normal : Spacing.none,
                  top: Spacing.small,
                ),
                child: Material(
                  elevation: 2,
                  color: context.colorScheme.surfaceContainerHighest,
                  clipBehavior: Clip.antiAlias,
                  shape: RoundedRectangleBorder(
                    side: BorderSide(color: widget.dropDownBorderColor ?? Colors.transparent),
                    borderRadius: ShapeBorderRadius.medium,
                  ),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (widget.enableSearch) ...[
                        Padding(
                          padding: const EdgeInsets.fromLTRB(
                            Spacing.normal,
                            Spacing.small,
                            Spacing.normal,
                            Spacing.xSmall,
                          ),
                          child: SearchTextField(
                            controller: _searchController,
                            onChanged: _onSearchChanged,
                          ),
                        ),
                        Divider(
                          height: 1,
                          color: context.colorScheme.onSurface.applyOpacity(0.08),
                        ),
                      ],
                      ConstrainedBox(
                        constraints: BoxConstraints(maxHeight: widget.optionsMaxHeight),
                        child: ValueListenableBuilder<List<T>>(
                          valueListenable: _itemList,
                          builder: (context, list, _) {
                            return list.isEmpty
                                ? Padding(
                                    padding: const EdgeInsets.symmetric(vertical: Spacing.normal),
                                    child: Center(
                                      child: Text(widget.noDataText ?? AppLocalizations.of(context).noDataFound),
                                    ),
                                  )
                                : Scrollbar(
                                    controller: _scrollController,
                                    thumbVisibility: list.length > 4,
                                    child: TransparentCard(
                                      shape: ShapeBorderRadius.small,
                                      color: widget.dropDownListBackgroundColor ??
                                          context.colorScheme.surfaceContainerHighest,
                                      child: ListView.separated(
                                        controller: _scrollController,
                                        shrinkWrap: true,
                                        physics: const ClampingScrollPhysics(),
                                        padding: const EdgeInsets.symmetric(
                                          horizontal: Spacing.small,
                                          vertical: Spacing.xSmall,
                                        ),
                                        itemCount: list.length,
                                        separatorBuilder: (context, index) => Divider(
                                          height: 1,
                                          thickness: 1,
                                          color: context.colorScheme.onSurface.applyOpacity(0.08),
                                        ),
                                        itemBuilder: (context, index) {
                                          final item = list[index];
                                          final isSelected = item == _selectedItem;
                                          return Material(
                                            color: Colors.transparent,
                                            child: InkWell(
                                              onTap: () => _onOptionSelected(item),
                                              borderRadius: ShapeBorderRadius.small,
                                              child: Padding(
                                                padding: const EdgeInsets.symmetric(
                                                  horizontal: Spacing.small,
                                                  vertical: Spacing.small,
                                                ),
                                                child: Text(
                                                  widget.itemModel?.call(item) ?? (item == null ? '' : item.toString()),
                                                  style: context.textTheme.bodyMedium?.copyWith(
                                                    color: isSelected
                                                        ? context.colorScheme.primary
                                                        : context.colorScheme.onSurface,
                                                    fontWeight: isSelected ? FontWeight.w600 : FontWeight.w500,
                                                  ),
                                                ),
                                              ),
                                            ),
                                          );
                                        },
                                      ),
                                    ),
                                  );
                          },
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            );
          },
        ),
      ],
    );
  }
}

class ActionIcon extends StatelessWidget {
  final Widget icon;
  final VoidCallback? onPressed;
  final VisualDensity? visualDensity;
  final String? tooltip;
  final double? iconSize;
  final double? splashRadius;

  const ActionIcon({
    super.key,
    required this.onPressed,
    required this.icon,
    this.visualDensity = VisualDensity.compact,
    this.tooltip,
    this.iconSize,
    this.splashRadius,
  });

  @override
  Widget build(BuildContext context) {
    return IconButton(
      icon: icon,
      onPressed: onPressed,
      visualDensity: visualDensity,
      tooltip: tooltip,
      iconSize: iconSize,
      splashRadius: splashRadius,
    );
  }
}
