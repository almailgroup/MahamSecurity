import 'dart:async';
import 'dart:math' as math;
import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class CustomDropDown extends StatefulWidget {
  final String? value;
  final String? hintText;
  final String? labelText;
  final ValueChanged<String?>? onChanged;
  final List<String> items;
  final FormFieldValidator<String>? validator;
  final FocusNode? focus;
  final VoidCallback? onPressed;
  final VoidCallback? onCannotPick;
  final bool? isReadOnly;
  final bool dropDownPadding;
  final bool canPick;
  final EdgeInsetsGeometry? contentPadding;
  final Color? dropDownBorderColor;
  final Color? dropDownFillColor;
  final Color? dropDownListBackgroundColor;

  const CustomDropDown({
    required this.items,
    required this.value,
    required this.onChanged,
    required this.hintText,
    this.validator,
    this.labelText,
    this.onPressed,
    this.focus,
    this.isReadOnly,
    this.dropDownPadding = true,
    super.key,
    this.canPick = true,
    this.onCannotPick,
    this.contentPadding,
    this.dropDownBorderColor,
    this.dropDownFillColor,
    this.dropDownListBackgroundColor,
  });

  @override
  State<CustomDropDown> createState() => _CustomDropDownState();
}

class _CustomDropDownState extends State<CustomDropDown> {
  late final FocusNode _focus;
  final ValueNotifier<Iterable<String>> _itemList = ValueNotifier([]);
  final ValueNotifier<bool> _isOptionVisible = ValueNotifier(false);
  final GlobalKey<FormState> _key = GlobalKey<FormState>();
  final _controller = TextEditingController();
  String? _selectedItem;

  void _updateSelectedItem(String? value) {
    _selectedItem = value;
    Timer.run(() => _controller.text = value ?? '');
  }

  @override
  void initState() {
    _focus = widget.focus ?? FocusNode();
    if (widget.value != null) {
      _updateSelectedItem(widget.items.firstWhereOrNull((element) => element == widget.value));
    }
    _itemList.value = widget.items;
    super.initState();
  }

  @override
  void didUpdateWidget(covariant CustomDropDown oldWidget) {
    _updateSelectedItem(
      widget.value == null ? null : widget.items.firstWhereOrNull((element) => element == widget.value),
    );
    super.didUpdateWidget(oldWidget);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _onOptionSelected(String item) {
    _isOptionVisible.value = !_isOptionVisible.value;
    setState(() => _updateSelectedItem(item));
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
          validator: (_) => widget.validator?.call(widget.value),
          focusNode: _focus,
          onTap: () {
            if (widget.canPick) {
              _isOptionVisible.value = !_isOptionVisible.value;
            } else {
              widget.onCannotPick?.call();
            }
          },
          onTapOutside: (event) => FocusScope.of(context).unfocus(),
          contentPadding: widget.contentPadding,
          fillColor: widget.dropDownFillColor,
          hintText: widget.hintText,
          suffixIcon:
              (widget.isReadOnly ?? false)
                  ? const SizedBox.shrink()
                  : Padding(
                    padding: const EdgeInsets.only(right: 2.0),
                    child: ActionIcon(
                      onPressed: () {
                        _isOptionVisible.value = !_isOptionVisible.value;
                      },
                      icon: ValueListenableBuilder<bool>(
                        valueListenable: _isOptionVisible,
                        builder: (context, isVisible, child) {
                          return AnimatedContainer(
                            duration: const Duration(milliseconds: 100),
                            transform: Matrix4.rotationZ(isVisible ? math.pi / 1 : 0),
                            transformAlignment: Alignment.center,
                            child: SvgImageFromAsset(SvgIcons.icnDropDown, color: context.colorScheme.onSurface),
                          );
                        },
                      ),
                    ),
                  ),
        ),
        const Gap(Spacing.small),
        ValueListenableBuilder<bool>(
          valueListenable: _isOptionVisible,
          builder: (context, isVisible, _) {
            return Visibility(
              visible: (isVisible && (!(widget.isReadOnly ?? false))),
              child: Material(
                elevation: 0,
                color: context.colorScheme.onPrimary,
                shape: RoundedRectangleBorder(
                  side: BorderSide(color: widget.dropDownBorderColor ?? Colors.transparent),
                  borderRadius: ShapeBorderRadius.medium,
                ),
                child: ConstrainedBox(
                  constraints: BoxConstraints(
                    maxHeight: _itemList.value.length >= 3 ? 130 : _itemList.value.length * 48,
                  ),
                  child: ValueListenableBuilder<Iterable<String>>(
                    valueListenable: _itemList,
                    builder: (context, list, __) {
                      return list.isEmpty
                          ? const Center(child: Text('No Data Found'))
                          : /*TransparentCard(
                            color: widget.dropDownListBackgroundColor,
                            child: Padding(
                              padding: const EdgeInsets.fromLTRB(Spacing.normal, Spacing.xSmall, Spacing.normal, 0),
                              child: ListView.separated(
                                shrinkWrap: true,
                                physics: const AlwaysScrollableScrollPhysics(),
                                // Disable scrolling
                                separatorBuilder:
                                    (context, index) =>
                                        Divider(color: context.colorScheme.onSurface.applyOpacity(0.08)),
                                itemBuilder: (context, index) {
                                  final item = list.elementAt(index);
                                  return ListTile(
                                    dense: true,
                                    shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.small),
                                    contentPadding: EdgeInsets.zero,
                                    tileColor: Colors.transparent,
                                    visualDensity: VisualDensity.compact,
                                    title: Text(
                                      item.toString(),
                                      style: context.textTheme.bodyMedium?.copyWith(
                                        color:
                                            item == _selectedItem
                                                ? context.colorScheme.primary
                                                : context.colorScheme.onSurface,
                                        fontWeight: item == _selectedItem ? FontWeight.w600 : FontWeight.w500,
                                      ),
                                    ),
                                    onTap: () => _onOptionSelected(item),
                                  );
                                },
                                itemCount: list.length,
                              ),
                            ),
                          );*/ TransparentCard(
                            color: widget.dropDownListBackgroundColor,
                            child: CustomScrollView(
                              clipBehavior: Clip.hardEdge,
                              scrollBehavior: ScrollConfiguration.of(context).copyWith(
                                scrollbars: true,
                                overscroll: false,
                                physics:
                                    list.isEmpty ? const NeverScrollableScrollPhysics() : const ClampingScrollPhysics(),
                                platform: context.theme.platform,
                              ),
                              slivers: [
                                SliverPadding(
                                  padding: const EdgeInsets.fromLTRB(Spacing.normal, Spacing.xSmall, Spacing.normal, 0),
                                  sliver: SliverList.separated(
                                    separatorBuilder:
                                        (context, index) =>
                                            Divider(color: context.colorScheme.onSurface.applyOpacity(0.08)),
                                    itemBuilder: (context, index) {
                                      final item = list.elementAt(index);
                                      return ListTile(
                                        dense: true,
                                        shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.small),
                                        contentPadding: EdgeInsets.zero,
                                        tileColor: Colors.transparent,
                                        visualDensity: VisualDensity.compact,
                                        title: Text(
                                          item.toString(),
                                          style: context.textTheme.bodyMedium?.copyWith(
                                            color:
                                                item == _selectedItem
                                                    ? context.colorScheme.primary
                                                    : context.colorScheme.onSurface,
                                            fontWeight: item == _selectedItem ? FontWeight.w600 : FontWeight.w500,
                                          ),
                                        ),
                                        onTap: () => _onOptionSelected(list.elementAt(index)),
                                      );
                                    },
                                    itemCount: list.length,
                                  ),
                                ),
                              ],
                            ),
                          );
                    },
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
