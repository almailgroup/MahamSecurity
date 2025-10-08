import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  PaginationEllipsis,
} from "@/components/ui/pagination";
import { convertToArabicNumerals } from "@/utils/numeralUtils";

type PaginationProps = {
  totalCount: number;
  currentPage: number;
  totalPages: number;
  lng?: string;
  onPageChange: (page: number) => void;
};

export default function PaginationCard({
  currentPage,
  totalPages,
  lng = "en",
  onPageChange,
}: PaginationProps) {
  const handlePageClick = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      onPageChange(page);
    }
  };

  const renderPageNumbers = () => {
    const pages = [];

    // Always show first page
    if (currentPage > 2) {
      pages.push(
        <PaginationItem key={1}>
          <PaginationLink onClick={() => handlePageClick(1)}>
            {convertToArabicNumerals(String(1), lng)}
          </PaginationLink>
        </PaginationItem>
      );

      // Add ellipsis if there's a gap
      if (currentPage > 3) {
        pages.push(
          <PaginationItem key="start-ellipsis">
            <PaginationEllipsis />
          </PaginationItem>
        );
      }
    }

    // Current page and adjacent pages
    for (let i = Math.max(currentPage - 1, 1); i <= Math.min(currentPage + 1, totalPages); i++) {
      pages.push(
        <PaginationItem key={i}>
          <PaginationLink
            isActive={currentPage === i}
            onClick={() => handlePageClick(i)}
          >
            {convertToArabicNumerals(String(i), lng)}
          </PaginationLink>
        </PaginationItem>
      );
    }

    // Add ellipsis and last page if needed
    if (currentPage < totalPages - 2) {
      pages.push(
        <PaginationItem key="end-ellipsis">
          <PaginationEllipsis />
        </PaginationItem>
      );

      // Always show last page
      pages.push(
        <PaginationItem key={totalPages}>
          <PaginationLink onClick={() => handlePageClick(totalPages)}>
            {convertToArabicNumerals(String(totalPages), lng)}
          </PaginationLink>
        </PaginationItem>
      );
    } else if (currentPage === totalPages - 2) {
      // If we're close to the end, just show the last page
      pages.push(
        <PaginationItem key={totalPages}>
          <PaginationLink onClick={() => handlePageClick(totalPages)}>
            {convertToArabicNumerals(String(totalPages), lng)}
          </PaginationLink>
        </PaginationItem>
      );
    }

    return pages;
  };

  return (
    <Pagination className="justify-end">
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious
            onClick={() => handlePageClick(currentPage - 1)}
            aria-disabled={currentPage === 1}
            className={currentPage === 1 ? "pointer-events-none opacity-50" : ""}
          />
        </PaginationItem>
        {renderPageNumbers()}
        <PaginationItem>
          <PaginationNext
            onClick={() => handlePageClick(currentPage + 1)}
            aria-disabled={currentPage === totalPages}
            className={currentPage === totalPages ? "pointer-events-none opacity-50" : ""}
          />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}