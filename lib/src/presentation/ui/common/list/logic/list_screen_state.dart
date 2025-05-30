import 'package:equatable/equatable.dart';

final class CommonListState extends Equatable {
  final List<String> allItems;
  final List<String> filteredItems;
  final String? selectedItem;
  final List<String> multipleSelectedItems;
  final String searchQuery;

  const CommonListState({
    this.allItems = const [],
    this.filteredItems = const [],
    this.selectedItem,
    this.multipleSelectedItems = const [],
    this.searchQuery = '',
  });

  @override
  List<Object?> get props => [allItems, filteredItems, selectedItem, searchQuery, multipleSelectedItems];

  CommonListState copyWith({
    List<String>? allItems,
    List<String>? filteredItems,
    String? selectedItem,
    List<String>? multipleSelectedItems,
    String? searchQuery,
  }) {
    return CommonListState(
      allItems: allItems ?? this.allItems,
      filteredItems: filteredItems ?? this.filteredItems,
      selectedItem: selectedItem ?? this.selectedItem,
      multipleSelectedItems: multipleSelectedItems ?? this.multipleSelectedItems,
      searchQuery: searchQuery ?? this.searchQuery,
    );
  }
}
